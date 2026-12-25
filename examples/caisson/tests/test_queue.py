import concurrent.futures
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

from caisson import queue


class QueueTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.TemporaryDirectory()
        self.addCleanup(self.root.cleanup)
        self.db = Path(self.root.name) / "queue.sqlite"
        queue.initialize(self.db)

    def enqueue(self, **kwargs):
        return queue.enqueue(self.db, split="heldout", task_id="heldout-000",
                             action="comma_header", **kwargs)

    def test_duplicate_submission_not_extra_sample(self):
        job = self.enqueue()
        self.assertEqual(self.enqueue(), job)
        self.assertNotEqual(self.enqueue(trial_id="independent-rollout"), job)
        self.assertEqual(queue.report(self.db)["counts"]["pending"], 2)

    def test_concurrent_claim_has_one_owner_until_lease_expires(self):
        job = self.enqueue()
        barrier = threading.Barrier(2)

        def race():
            barrier.wait(timeout=2)
            return queue.claim(self.db, now=1, lease_seconds=2)

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            a, b = [pool.submit(race) for _ in range(2)]
            winners = [claim for claim in (a.result(timeout=7), b.result(timeout=7))
                       if claim is not None]
        self.assertEqual(len(winners), 1)
        self.assertEqual(winners[0].job_id, job)
        self.assertIsNone(queue.claim(self.db, now=2))

    def test_expired_and_replaced_workers_are_fenced(self):
        self.enqueue()
        first = queue.claim(self.db, lease_seconds=1, now=10)
        outcome = {"outcome": "pass", "reward": 1}
        self.assertFalse(queue.complete(self.db, first, outcome, now=11))
        replacement = queue.claim(self.db, lease_seconds=2, now=11)
        self.assertEqual(replacement.number, 2)
        self.assertFalse(queue.complete(self.db, first, outcome, now=11))
        self.assertTrue(queue.complete(self.db, replacement, outcome, now=12))
        self.assertFalse(queue.complete(self.db, replacement, outcome, now=12))
        self.assertEqual(queue.report(self.db)["counts"]["pass"], 1)

    def test_process_death_rolls_back_pending_publication(self):
        job_id = self.enqueue()
        crashed = subprocess.run(
            [sys.executable, "-c", """
from caisson import queue
import sys
p = sys.argv[1]
job = queue.claim(p, now=100, lease_seconds=1)
result = queue._execute(job)
queue.complete(p, job, result, now=100, crash_before_commit=True)
""", str(self.db)], timeout=10, check=False,
        )
        self.assertEqual(crashed.returncode, 75)
        pending = queue.report(self.db)
        self.assertEqual(pending["counts"]["pass"], 0)
        self.assertEqual(pending["counts"]["running"], 1)
        self.assertIsNone(pending["jobs"][0]["result"])
        self.assertIsNone(pending["attempts"][0]["outcome"])
        retried = queue.work_once(self.db)
        self.assertEqual(retried, {"status": "published", "job_id": job_id, "attempt": 2})
        self.assertEqual(queue.work_once(self.db), {"status": "idle"})
        final = queue.report(self.db)
        self.assertEqual(final["counts"]["pass"], 1)
        self.assertEqual(final["counts"]["model_failure"], 0)
        self.assertEqual(final["jobs"][0]["result"]["reward"], 1)
        self.assertEqual([row["outcome"] for row in final["attempts"]], ["expired", "pass"])

    def test_expired_retry_budget_is_not_model_failure(self):
        self.enqueue(max_attempts=1)
        queue.claim(self.db, now=100, lease_seconds=1)
        self.assertIsNone(queue.claim(self.db, now=101))
        final = queue.report(self.db)
        self.assertEqual(final["counts"]["verifier_error"], 1)
        self.assertEqual(final["counts"]["model_failure"], 0)
        self.assertIsNone(final["jobs"][0]["result"]["reward"])

    def test_broken_runner_is_not_model_failure(self):
        self.enqueue()
        with patch.object(queue, "rollout", side_effect=RuntimeError("internal fault")):
            self.assertEqual(queue.work_once(self.db)["status"], "published")
        final = queue.report(self.db)
        self.assertEqual(final["counts"]["verifier_error"], 1)
        self.assertEqual(final["counts"]["model_failure"], 0)
        self.assertIsNone(final["jobs"][0]["result"]["reward"])

    def test_demo_does_not_overwrite_existing_data(self):
        with self.assertRaises(FileExistsError):
            queue.demo(self.db)
        self.assertEqual(queue.report(self.db)["jobs"], [])
