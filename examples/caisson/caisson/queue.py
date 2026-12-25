"""Durable local rollout queue for the built-in, bounded repair recipes only.

Each worker holds at most one job. The lease fences writes, not execution: an
expired worker may still be running when a fresh worker takes over. Local fixture
work is finite and has no external side effects; production workers need separate
capacity controls and genuinely interruptible execution.
"""

from __future__ import annotations

import argparse
from contextlib import closing, contextmanager
from dataclasses import dataclass
import hashlib
import json
import math
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time
import uuid

from .environment import ACTIONS, rollout, tasks

SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
    job_id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    max_attempts INTEGER NOT NULL CHECK(max_attempts > 0),
    attempts INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending', 'running', 'done')),
    token TEXT,
    expires_at REAL,
    result TEXT,
    CHECK((status = 'running') = (token IS NOT NULL)),
    CHECK((status = 'running') = (expires_at IS NOT NULL)),
    CHECK((status = 'done') = (result IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS attempts (
    job_id TEXT NOT NULL REFERENCES jobs(job_id),
    number INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    claimed_at REAL NOT NULL,
    finished_at REAL,
    outcome TEXT CHECK(outcome IN ('expired', 'pass', 'model_failure', 'verifier_error')),
    PRIMARY KEY(job_id, number)
);
"""


def _json(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)


def _connect(path):
    conn = sqlite3.connect(path, timeout=5, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA synchronous = FULL")
    return conn


def initialize(path):
    with closing(_connect(path)) as conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)


@contextmanager
def _transaction(path):
    # One SQLite writer can acquire this lock. Never run a rollout in this block.
    with closing(_connect(path)) as conn:
        conn.execute("BEGIN IMMEDIATE")
        try:
            yield conn
        except BaseException:
            conn.rollback()
            raise
        else:
            conn.commit()


def _task(split, task_id):
    for item in tasks(split):
        if item["id"] == task_id:
            return item
    raise ValueError(f"unknown built-in task: {split}/{task_id}")


def _revision(task):
    return hashlib.sha256(_json(task).encode("utf-8")).hexdigest()


def enqueue(path, *, split, task_id, action, max_attempts=3, trial_id="fixture"):
    """Replay the same submission without silently creating another job.

    Set a different trial_id for a deliberately independent sample; retries keep
    the original ID and are not extra model samples.
    """
    if action not in ACTIONS and action != "noop":
        raise ValueError("only built-in actions are allowed")
    if split not in ("train", "heldout"):
        raise ValueError("unknown fixture split")
    if type(max_attempts) is not int or not 1 <= max_attempts <= 10:
        raise ValueError("max_attempts must be an integer from 1 to 10")
    if not isinstance(trial_id, str) or not 1 <= len(trial_id) <= 128:
        raise ValueError("trial_id must contain 1 to 128 characters")
    task = _task(split, task_id)
    payload = _json(
        {"split": split, "task_id": task_id, "task_revision": _revision(task),
         "action": action, "trial_id": trial_id}
    )
    job_id = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    with _transaction(path) as conn:
        conn.execute(
            "INSERT INTO jobs(job_id,payload,max_attempts) VALUES(?,?,?) "
            "ON CONFLICT(job_id) DO NOTHING", (job_id, payload, max_attempts)
        )
        current = conn.execute("SELECT max_attempts FROM jobs WHERE job_id=?", (job_id,)).fetchone()
        if current["max_attempts"] != max_attempts:
            raise ValueError("the existing job has a different retry budget")
    return job_id


@dataclass(frozen=True)
class Claim:
    job_id: str
    token: str
    number: int
    payload: dict


def claim(path, *, lease_seconds=30, now=None):
    if not math.isfinite(lease_seconds) or lease_seconds <= 0:
        raise ValueError("lease must be positive and finite")
    with _transaction(path) as conn:
        # Sample clock after obtaining the lock, not while waiting for it.
        instant = time.time() if now is None else now
        if not math.isfinite(instant) or not math.isfinite(instant + lease_seconds):
            raise ValueError("lease clock must be finite")
        while True:
            row = conn.execute(
                """SELECT * FROM jobs WHERE status='pending'
                   OR (status='running' AND expires_at <= ?)
                   ORDER BY rowid LIMIT 1""", (instant,)
            ).fetchone()
            if row is None:
                return None
            job_id = row["job_id"]
            if row["status"] == "running":
                conn.execute(
                    "UPDATE attempts SET outcome='expired',finished_at=? WHERE token=?",
                    (instant, row["token"]),
                )
            if row["attempts"] >= row["max_attempts"]:
                conn.execute(
                    """UPDATE jobs SET status='done',token=NULL,expires_at=NULL,result=?
                       WHERE job_id=?""",
                    (_json({"outcome": "verifier_error", "reward": None,
                            "reason": "lease_attempts_exhausted"}), job_id),
                )
                continue
            token = uuid.uuid4().hex
            number = row["attempts"] + 1
            conn.execute(
                """UPDATE jobs SET status='running',token=?,expires_at=?,attempts=?
                   WHERE job_id=?""", (token, instant + lease_seconds, number, job_id)
            )
            conn.execute(
                "INSERT INTO attempts(job_id,number,token,claimed_at) VALUES(?,?,?,?)",
                (job_id, number, token, instant),
            )
            return Claim(job_id, token, number, json.loads(row["payload"]))


def _validate_result(result):
    rewards = {"pass": 1, "model_failure": 0, "verifier_error": None}
    outcome = result.get("outcome")
    if outcome not in rewards or "reward" not in result:
        raise ValueError("invalid rollout outcome")
    expected = rewards[outcome]
    reward = result["reward"]
    if type(reward) is not type(expected) or reward != expected:
        raise ValueError("invalid reward for rollout outcome")
    return _json(result)


def complete(path, job, result, *, now=None, crash_before_commit=False):
    """Publish once. An expired or replaced claimant can't write a result."""
    encoded = _validate_result(result)
    with _transaction(path) as conn:
        instant = time.time() if now is None else now
        if not math.isfinite(instant):
            raise ValueError("lease clock must be finite")
        wrote = conn.execute(
            """UPDATE jobs SET status='done',token=NULL,expires_at=NULL,result=?
               WHERE job_id=? AND status='running' AND token=? AND expires_at > ?""",
            (encoded, job.job_id, job.token, instant),
        ).rowcount
        if wrote != 1:
            return False
        conn.execute(
            "UPDATE attempts SET outcome=?,finished_at=? WHERE token=?",
            (result["outcome"], instant, job.token),
        )
        if crash_before_commit:
            # CLI recovery exercise only. Bypass finally/rollback to force SQLite
            # to recover a hard process death after both writes but before COMMIT.
            os._exit(75)
        return True


def _execute(job):
    payload = job.payload
    task = _task(payload["split"], payload["task_id"])
    if _revision(task) != payload["task_revision"]:
        return {"outcome": "verifier_error", "reward": None, "reason": "fixture_revision_changed"}
    # No user code, shell, network, model request or unbounded input is run here.
    return rollout(task, payload["action"])


def work_once(path, *, lease_seconds=30, crash_before_commit=False):
    job = claim(path, lease_seconds=lease_seconds)
    if job is None:
        return {"status": "idle"}
    try:
        result = _execute(job)
        _validate_result(result)
    except Exception as error:
        result = {"outcome": "verifier_error", "reward": None,
                  "reason": "runner_error", "error_type": type(error).__name__}
    published = complete(path, job, result, crash_before_commit=crash_before_commit)
    return {"status": "published" if published else "lease_lost",
            "job_id": job.job_id, "attempt": job.number}


def report(path):
    with closing(_connect(path)) as conn:
        # One consistent read snapshot for jobs and their histories.
        conn.execute("BEGIN")
        jobs = conn.execute("SELECT * FROM jobs ORDER BY rowid").fetchall()
        attempts = conn.execute(
            "SELECT job_id,number,outcome FROM attempts ORDER BY job_id,number"
        ).fetchall()
    rows = []
    counts = {"pass": 0, "model_failure": 0, "verifier_error": 0,
              "pending": 0, "running": 0}
    for row in jobs:
        result = json.loads(row["result"]) if row["result"] else None
        counts[result["outcome"] if result else row["status"]] += 1
        rows.append({"job_id": row["job_id"], "status": row["status"],
                     "payload": json.loads(row["payload"]), "result": result})
    return {"counts": counts, "jobs": rows, "attempts": [dict(row) for row in attempts]}


def demo(path):
    # Reserve a new file atomically. Never erase existing learner data.
    with Path(path).open("xb"):
        pass
    initialize(path)
    task = tasks("heldout")[0]
    job = enqueue(path, split="heldout", task_id=task["id"], action="comma_header")
    crashed = subprocess.run(
        [sys.executable, "-m", "caisson.queue", "worker", "--db", str(path),
         "--lease-seconds", "1", "--crash-before-commit"], timeout=10, check=False
    )
    if crashed.returncode != 75:
        raise RuntimeError(f"expected simulated hard crash; got {crashed.returncode}")
    after_crash = report(path)
    if after_crash["counts"]["running"] != 1:
        raise RuntimeError("crashed worker published an outcome")
    time.sleep(1.05)
    replacement = work_once(path)
    final = report(path)
    if replacement["job_id"] != job or final["counts"]["pass"] != 1:
        raise RuntimeError("replacement worker did not publish the expected outcome")
    return {"crash_exit_code": crashed.returncode,
            "published_after_crash": sum(after_crash["counts"][key]
                                         for key in ("pass", "model_failure", "verifier_error")),
            "replacement": replacement, **final}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("init", "enqueue", "worker", "report", "demo"):
        sub = commands.add_parser(name)
        sub.add_argument("--db", required=True, type=Path)
        if name == "enqueue":
            sub.add_argument("--split", choices=("train", "heldout"), required=True)
            sub.add_argument("--task", required=True)
            sub.add_argument("--action", choices=(*ACTIONS, "noop"), required=True)
            sub.add_argument("--trial-id", default="fixture")
            sub.add_argument("--max-attempts", type=int, default=3)
        if name == "worker":
            sub.add_argument("--lease-seconds", type=float, default=30)
            sub.add_argument("--crash-before-commit", action="store_true")
    args = parser.parse_args(argv)
    if args.command == "demo":
        value = demo(args.db)
    elif args.command == "init":
        initialize(args.db)
        value = {"status": "initialized"}
    else:
        if not args.db.is_file():
            parser.error("queue DB does not exist; initialize it first")
        if args.command == "enqueue":
            job_id = enqueue(args.db, split=args.split, task_id=args.task,
                             action=args.action, trial_id=args.trial_id,
                             max_attempts=args.max_attempts)
            value = {"job_id": job_id}
        elif args.command == "worker":
            value = work_once(args.db, lease_seconds=args.lease_seconds,
                              crash_before_commit=args.crash_before_commit)
        else:
            value = report(args.db)
    print(json.dumps(value, indent=2, sort_keys=True, allow_nan=False))


if __name__ == "__main__":
    main()
