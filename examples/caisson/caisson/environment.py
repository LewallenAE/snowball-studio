"""A deterministic, local CSV-to-SQLite repair task with a trusted verifier.

The policy sees only the prompt and observation features, not the expected rows.
A candidate selects a built-in parser recipe; no submitted code is executed.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import sqlite3
from typing import Any

REVISION = "caisson-csv-sqlite-v1"
ACTIONS = (
    "comma_header",
    "comma_no_header",
    "semicolon_header",
    "semicolon_no_header",
)
FEATURE_COUNT = 3
_RECIPES = {
    "comma_header": (",", True),
    "comma_no_header": (",", False),
    "semicolon_header": (";", True),
    "semicolon_no_header": (";", False),
}
_NAMES = ("Ada", "Lin", "Grace", "Edsger", "Barbara", "Katherine")
_HELD_OUT_NAMES = ('Ada, Jr.', 'Li; Ming', 'Grace "G"', "Åse", "Nguyễn", "Søren")


def _features(source: str) -> tuple[float, ...]:
    """Bias, punctuation evidence, and whether the first field is an identifier."""
    first_line = source.splitlines()[0]
    comma, semicolon = first_line.count(","), first_line.count(";")
    punctuation = (semicolon - comma) / max(1, comma + semicolon)
    return 1.0, punctuation, 1.0 if first_line.startswith("id") else -1.0


def _digest(fixture: dict[str, Any]) -> str:
    payload = {k: fixture[k] for k in ("id", "revision", "split", "csv", "expected_rows")}
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    ).hexdigest()


def tasks(split: str) -> list[dict[str, Any]]:
    """Return fresh trusted task dicts for one balanced, deterministic split."""
    if split not in {"train", "heldout"}:
        raise ValueError("split must be train or heldout")
    cases = 8 if split == "train" else 4
    names = _NAMES if split == "train" else _HELD_OUT_NAMES
    offset = 10 if split == "train" else 1000
    fixtures = []
    for i in range(cases):
        for family, (delimiter, header) in enumerate(_RECIPES.values()):
            # Assign distinct records to every task, not just distinct manifests.
            count = 2 + i % 3
            start = offset + (i * len(ACTIONS) + family) * 10
            rows = [(start + j, names[(i + family + j) % len(names)]) for j in range(count)]
            stream = io.StringIO(newline="")
            writer = csv.writer(
                stream,
                delimiter=delimiter,
                lineterminator="\n" if split == "train" else "\r\n",
            )
            if header:
                writer.writerow(("id", "name"))
            writer.writerows(rows)
            source = stream.getvalue()
            fixture = {
                "id": f"{split}-{i * len(ACTIONS) + family:03d}",
                "revision": REVISION,
                "split": split,
                "prompt": "Select a parser recipe that imports the id and name records.",
                "csv": source,
                "features": _features(source),
                "expected_rows": tuple(rows),
            }
            fixture["fixture_sha256"] = _digest(fixture)
            fixtures.append(fixture)
    return fixtures


def _import_rows(connection: sqlite3.Connection, source: str, action: str) -> None:
    connection.execute(
        "CREATE TABLE records (id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK (length(name) > 0))"
    )
    delimiter, header = _RECIPES[action]
    records = csv.reader(io.StringIO(source, newline=""), delimiter=delimiter, strict=True)
    if header and next(records, None) != ["id", "name"]:
        raise ValueError("missing or inconsistent header")
    with connection:
        for row in records:
            if len(row) != 2:
                raise ValueError("expected exactly two fields")
            connection.execute(
                "INSERT INTO records (id, name) VALUES (?, ?)", (int(row[0]), row[1])
            )


def rollout(task: dict[str, Any], action: str) -> dict[str, Any]:
    """Run an allowlisted recipe and score committed SQLite state, not candidate text."""
    evidence: dict[str, Any] = {
        "task_id": task.get("id"),
        "task_revision": task.get("revision"),
        "fixture_sha256": task.get("fixture_sha256"),
        "verifier_revision": REVISION,
        "action": action,
        "steps": [],
    }

    def finish(outcome: str, reward: int | None, reason: str) -> dict[str, Any]:
        return {**evidence, "outcome": outcome, "reward": reward, "reason": reason}

    try:
        if task["revision"] != REVISION or task["fixture_sha256"] != _digest(task):
            return finish("verifier_error", None, "fixture_identity_mismatch")
        source = task["csv"]
        expected = sorted(tuple(row) for row in task["expected_rows"])
        if not expected:
            return finish("verifier_error", None, "empty_expected_rows")
        evidence["steps"].append("fixture_validated")
    except (KeyError, TypeError, ValueError):
        return finish("verifier_error", None, "malformed_fixture")

    if action == "noop":
        return finish("model_failure", 0, "no_import_attempted")
    if not isinstance(action, str) or action not in _RECIPES:
        return finish("model_failure", 0, "invalid_recipe")

    try:
        connection = sqlite3.connect(":memory:")
        try:
            try:
                _import_rows(connection, source, action)
            except (csv.Error, ValueError, sqlite3.IntegrityError):
                return finish("model_failure", 0, "candidate_import_rejected")
            evidence["steps"].append("candidate_rows_committed")
            actual = connection.execute("SELECT id, name FROM records ORDER BY id").fetchall()
            evidence.update(actual_row_count=len(actual), expected_row_count=len(expected))
            evidence["steps"].append("trusted_sqlite_rows_compared")
            if actual != expected:
                return finish("model_failure", 0, "rows_do_not_match")
            return finish("pass", 1, "rows_match")
        finally:
            connection.close()
    except sqlite3.Error:
        # Query/connection failures are harness defects, not a negative reward.
        return finish("verifier_error", None, "sqlite_execution_error")
