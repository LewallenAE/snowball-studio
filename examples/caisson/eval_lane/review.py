"""Read sanitized traces and compare controlled rerun receipts without running agent code."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re

DATA = Path(__file__).with_name("data")
SCHEMA = 1
MAX_BYTES = 256 * 1024
CATEGORIES = (
    "agent_mistake", "underspecified_task", "verifier_issue", "infra_failure", "clean"
)
REVISION_NAMES = ("environment", "instructions", "runner", "verifier")
PHASES = ("task", "agent", "artifact", "verifier", "infra")
SCORES = {"pass": 1, "fail": 0, "unscored": None}
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}\Z")
DIGEST = re.compile(r"[a-f0-9]{64}\Z")


class InvalidTrace(ValueError):
    """A trace is malformed or is not a controlled comparison."""


def _strict_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise InvalidTrace("duplicate JSON member")
        result[key] = value
    return result


def _reject_constant(_):
    raise InvalidTrace("non-finite JSON constant")


def read_json(path):
    with Path(path).open("rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise InvalidTrace("trace exceeds 256 KiB")
    try:
        return json.loads(
            data, object_pairs_hook=_strict_object, parse_constant=_reject_constant
        )
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise InvalidTrace("invalid JSON document") from None


def _fields(value, expected, label):
    if type(value) is not dict or set(value) != set(expected):
        raise InvalidTrace(f"{label} fields must be: {', '.join(expected)}")


def _identifier(value, label):
    if type(value) is not str or not ID.fullmatch(value):
        raise InvalidTrace(f"{label} must be a short identifier")


def _digest(value, label):
    if type(value) is not str or not DIGEST.fullmatch(value):
        raise InvalidTrace(f"{label} must be a lowercase SHA-256 hex digest")


def _text(value, label):
    if (type(value) is not str or not value.strip() or len(value) > 600
            or any(ord(c) < 32 for c in value)):
        raise InvalidTrace(f"{label} must be nonempty, single-line text (max 600 characters)")


def _membership(value, choices, label):
    if type(value) is not str or value not in choices:
        raise InvalidTrace(f"unsupported {label}; use {', '.join(choices)}")


def validate(report):
    _fields(report, (
        "schema", "kind", "sanitized", "attempt_id", "run_id", "task_id",
        "fixture_sha256", "solution_sha256", "budget", "revisions", "events",
        "outcome", "diagnosis", "change",
    ), "trace")
    if type(report["schema"]) is not int or report["schema"] != SCHEMA:
        raise InvalidTrace("schema must be integer 1")
    _membership(report["kind"], ("manual", "synthetic"), "kind")
    if report["sanitized"] is not True:
        raise InvalidTrace("remove sensitive data and set sanitized to true before sharing")
    for key in ("attempt_id", "run_id", "task_id"):
        _identifier(report[key], key)
    for key in ("fixture_sha256", "solution_sha256"):
        _digest(report[key], key)
    _fields(report["budget"], ("max_steps", "timeout_seconds"), "budget")
    for key in ("max_steps", "timeout_seconds"):
        value = report["budget"][key]
        if type(value) is not int or not 1 <= value <= 100000:
            raise InvalidTrace(f"{key} must be an integer from 1 to 100000")
    _fields(report["revisions"], REVISION_NAMES, "revisions")
    for key in REVISION_NAMES:
        _identifier(report["revisions"][key], f"{key} revision")

    events = report["events"]
    if type(events) is not list or not 1 <= len(events) <= 100:
        raise InvalidTrace("events must contain 1 to 100 observations")
    seen = set()
    for event in events:
        _fields(event, ("id", "phase", "observation"), "event")
        _identifier(event["id"], "event ID")
        if event["id"] in seen:
            raise InvalidTrace("duplicate event ID")
        seen.add(event["id"])
        _membership(event["phase"], PHASES, "phase")
        _text(event["observation"], "observation")

    _fields(report["outcome"], ("status", "score"), "outcome")
    status, score = report["outcome"]["status"], report["outcome"]["score"]
    _membership(status, SCORES, "status")
    if type(score) is not type(SCORES[status]) or score != SCORES[status]:
        raise InvalidTrace("pass scores 1, fail scores 0, and unscored uses null")

    diagnosis = report["diagnosis"]
    _fields(diagnosis, ("category", "evidence", "reason"), "diagnosis")
    _membership(diagnosis["category"], CATEGORIES, "category")
    _text(diagnosis["reason"], "reason")
    evidence = diagnosis["evidence"]
    if (type(evidence) is not list or not evidence
            or any(type(item) is not str or item not in seen for item in evidence)
            or len(evidence) != len(set(evidence))):
        raise InvalidTrace("evidence must cite unique IDs of existing events")

    change = report["change"]
    if change is not None:
        _fields(change, ("component", "from", "to", "hypothesis"), "change")
        _membership(change["component"], REVISION_NAMES, "change component")
        for key in ("from", "to"):
            _identifier(change[key], f"change {key}")
        _text(change["hypothesis"], "hypothesis")
        if (change["from"] == change["to"]
                or change["to"] != report["revisions"][change["component"]]):
            raise InvalidTrace("change revisions must differ and match the receipt")
    return report


def compare(before, after):
    """Check control identities and summarize the reported outcome, not causality."""
    validate(before)
    validate(after)
    for key in ("kind", "attempt_id", "task_id", "fixture_sha256", "solution_sha256", "budget"):
        if before[key] != after[key]:
            raise InvalidTrace(f"comparison is not controlled: {key} changed")
    if before["run_id"] == after["run_id"]:
        raise InvalidTrace("the rerun must have a separate run_id")
    if before["change"] is not None or after["change"] is None:
        raise InvalidTrace("before must have no change; after must annotate the change")
    change = after["change"]
    differing = [name for name in REVISION_NAMES
                 if before["revisions"][name] != after["revisions"][name]]
    if differing != [change["component"]]:
        raise InvalidTrace("exactly the one annotated revision must change")
    if before["revisions"][change["component"]] != change["from"]:
        raise InvalidTrace("change from revision does not match the baseline")
    return {
        "kind": before["kind"], "attempt_id": before["attempt_id"],
        "task_id": before["task_id"], "controls_match": True, "change": change,
        "before": {key: before[key] for key in ("run_id", "outcome", "diagnosis")},
        "after": {key: after[key] for key in ("run_id", "outcome", "diagnosis")},
        "limit": "Reported controls match. This command does not rerun the agent or prove causality.",
    }


def drill(show_key=False):
    spec = read_json(DATA / "drills.json")
    print("Synthetic training traces. Start with the evidence, not the score.")
    print("Choose: " + ", ".join(CATEGORIES))
    print("Name the first bad handoff, cite event IDs, and propose one controlled rerun.")
    for item in spec["cases"]:
        print(f"\n{item['title']}")
        for event_id, observation in item["events"]:
            print(f"  [{event_id}] {observation}")
        if item["worked"] or show_key:
            print(f"  Answer: {item['category']} ({', '.join(item['evidence'])})")
            print(f"  Why: {item['reason']}")
            print(f"  One check: {item['rerun']}")
        else:
            print("  Your answer: category / evidence IDs / next check")
    if not show_key:
        print("\nAfter attempting the prompts: python3 -m eval_lane.review key")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("drill", help="worked trace and unlabeled prompts")
    commands.add_parser("key", help="evidence and explanations for synthetic prompts")
    controlled = commands.add_parser("compare", help="validate a single-change paired rerun")
    controlled.add_argument("--before", type=Path, required=True)
    controlled.add_argument("--after", type=Path, required=True)
    check = commands.add_parser("validate", help="validate a sanitized manual trace receipt")
    check.add_argument("--input", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.command in ("drill", "key"):
            drill(args.command == "key")
            return
        if args.command == "compare":
            value = compare(read_json(args.before), read_json(args.after))
        else:
            report = validate(read_json(args.input))
            value = {"valid": True, "kind": report["kind"], "task_id": report["task_id"],
                     "events": len(report["events"]),
                     "limit": "Schema and evidence pointers checked; observations and sanitization are not verified."}
    except (InvalidTrace, OSError) as error:
        parser.exit(2, f"Trace check failed: {error}\n")
    print(json.dumps(value, indent=2, sort_keys=True, allow_nan=False))


if __name__ == "__main__":
    main()
