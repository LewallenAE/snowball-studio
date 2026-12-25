"""Grade reviewed implementations by observing their SQLite state and return value."""
from __future__ import annotations

import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from collections.abc import Callable

from .fixtures import alternate, blind_sample, near_miss, oracle, starter

TASK_REVISION = "csv-reconciliation-v1"
Candidate = Callable[[sqlite3.Connection, str], int]
_CANDIDATES: dict[str, Candidate] = {
    "starter": starter.apply_batch,
    "oracle": oracle.apply_batch,
    "alternate": alternate.apply_batch,
    "near_miss": near_miss.apply_batch,
    "blind_sample": blind_sample.apply_batch,
}
HEADER = "event_id,amount\n"
BASE = (("old", 7), ("unrelated", 99))


@dataclass(frozen=True)
class Case:
    id: str
    parts: tuple[tuple[str, int | None], ...]
    rows: tuple[tuple[str, int], ...]


def _new(body: str, number: int) -> tuple[str, int]:
    return (HEADER + body, number)


def _bad(body: str) -> tuple[str, None]:
    return (HEADER + body, None)


def _final(*rows: tuple[str, int]) -> tuple[tuple[str, int], ...]:
    return tuple(sorted(BASE + rows))


CASES = (
    Case("new_rows", (_new("new,3\nfoo,5\n", 2),), _final(("new", 3), ("foo", 5))),
    Case("exact_retry", (_new("old,7\nnew,3\n", 1), _new("new,3\nold,7\n", 0)), _final(("new", 3))),
    Case("duplicate_within_batch", (_new("new,3\nnew,3\n", 1),), _final(("new", 3))),
    Case("existing_conflict_rollback", (_bad("new,3\nold,8\n"),), _final()),
    Case("internal_conflict_rollback", (_bad("new,3\nnew,4\n"),), _final()),
    Case("nonpositive_rollback", (_bad("new,3\nzero,0\n"), _bad("new,3\nnegative,-1\n")), _final()),
    Case("invalid_amount_rollback", (_bad("new,3\ninvalid,not-a-number\n"),), _final()),
    Case("malformed_csv_rollback", (_bad('new,3\n"unterminated,2\n'),), _final()),
    Case("wrong_field_count_rollback", (_bad("new,3\nmissing\n"), _bad("new,3\nextra,2,field\n")), _final()),
    Case("empty_id_rollback", (_bad("new,3\n,2\n"),), _final()),
    Case("wrong_header", (("amount,event_id\n3,new\n", None),), _final()),
    Case("quoted_ids_and_crlf", (('event_id,amount\r\n"id,with,comma",2\r\n', 1),), _final(("id,with,comma", 2))),
    Case("header_only", (_new("", 0),), _final()),
    Case("whitespace_id_rollback", (_bad("new,3\n  ,2\n"),), _final()),
    Case("out_of_range_rollback", (_bad("new,3\nbig,9223372036854775808\n"),), _final()),
    Case("integer_upper_boundary", (_new("big,9223372036854775807\n", 1),), _final(("big", 9223372036854775807))),
    Case("non_ascii_amount_rollback", (_bad("new,3\nwrong,٣\n"),), _final()),
)


def _rows(conn: sqlite3.Connection) -> tuple[tuple[str, int], ...]:
    return tuple(conn.execute("SELECT event_id, amount FROM events ORDER BY event_id"))


def _check(candidate: Candidate, case: Case) -> dict[str, str | bool]:
    def result(passed: bool, detail: str) -> dict[str, str | bool]:
        return {"id": case.id, "passed": passed, "detail": detail}

    directory = TemporaryDirectory(prefix="caisson-grade-")
    database = Path(directory.name) / "trial.sqlite"
    conn = sqlite3.connect(database)
    observer = sqlite3.connect(database)
    try:
        with conn:
            conn.execute("CREATE TABLE events(event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)")
            conn.executemany("INSERT INTO events VALUES (?, ?)", BASE)
        for source, count in case.parts:
            before = _rows(observer)
            try:
                actual = candidate(conn, source)
            except ValueError:
                if count is not None:
                    return result(False, "Valid input was rejected.")
                if conn.in_transaction or _rows(observer) != before:
                    return result(False, "Rejected batch changed existing SQLite state.")
            except Exception:
                return result(False, "Candidate raised an unexpected exception.")
            else:
                if count is None:
                    return result(False, "Invalid or conflicting input was accepted.")
                if conn.in_transaction:
                    return result(False, "Candidate left a transaction open instead of committing.")
                if type(actual) is not int or actual != count:
                    return result(False, "Return value did not match the number of newly inserted events.")
        if _rows(observer) != case.rows:
            return result(False, "Final SQLite rows did not match the expected state.")
        return result(True, "Return value and SQLite state match the contract.")
    finally:
        conn.close()
        observer.close()
        directory.cleanup()


def grade(candidate: str) -> dict:
    if candidate not in (*_CANDIDATES, "verifier_fault"):
        raise ValueError("unknown candidate fixture")
    checks = []
    outcome, reward = "verifier_error", None
    try:
        if candidate == "verifier_fault":
            raise sqlite3.OperationalError("simulated trusted fixture initialization failure")
        checks = [_check(_CANDIDATES[candidate], case) for case in CASES]
        expected = [case.id for case in CASES]
        if (
            not expected
            or len(set(expected)) != len(expected)
            or any(
                not isinstance(check, dict)
                or type(check.get("passed")) is not bool
                or not isinstance(check.get("detail"), str)
                for check in checks
            )
            or [check.get("id") for check in checks] != expected
        ):
            raise RuntimeError("incomplete or misidentified check evidence")
        passed = all(check["passed"] for check in checks)
        outcome, reward = ("pass", 1) if passed else ("model_failure", 0)
    except (sqlite3.Error, RuntimeError):
        # Results from a broken verifier are not negative labels or partial truth.
        checks = [{"id": "verifier_integrity", "passed": False, "detail": "Trusted fixture or check evidence unavailable; no score assigned."}]
    return {
        "candidate": candidate,
        "task_revision": TASK_REVISION,
        "outcome": outcome,
        "reward": reward,
        "checks": checks,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", required=True, choices=(*_CANDIDATES, "verifier_fault"))
    args = parser.parse_args()
    print(json.dumps(grade(args.candidate), allow_nan=False, sort_keys=True))


if __name__ == "__main__":
    main()
