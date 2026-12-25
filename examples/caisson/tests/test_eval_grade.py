import json
import subprocess
import sys
import unittest
from unittest.mock import patch

from eval_lane import grade


class ReconciliationGradeTest(unittest.TestCase):
    def test_two_distinct_implementations_pass(self):
        for name in ("oracle", "alternate"):
            with self.subTest(name=name):
                report = grade.grade(name)
                self.assertEqual(report["outcome"], "pass")
                self.assertEqual(report["reward"], 1)
                self.assertGreaterEqual(len(report["checks"]), 12)
                self.assertTrue(all(check["passed"] for check in report["checks"]))

    def test_unchanged_and_near_miss_fail(self):
        for name in ("starter", "near_miss"):
            with self.subTest(name=name):
                report = grade.grade(name)
                self.assertEqual(report["outcome"], "model_failure")
                self.assertEqual(report["reward"], 0)
                checks = {check["id"]: check["passed"] for check in report["checks"]}
                self.assertFalse(checks["existing_conflict_rollback"])
                if name == "near_miss":
                    self.assertTrue(checks["new_rows"])
                    self.assertTrue(checks["exact_retry"])
                    self.assertFalse(checks["nonpositive_rollback"])

    def test_right_state_on_callers_connection_is_not_committed_evidence(self):
        def writes_without_commit(conn, _source):
            conn.execute("INSERT INTO events VALUES ('new', 3), ('foo', 5)")
            return 2

        result = grade._check(writes_without_commit, grade.CASES[0])
        self.assertFalse(result["passed"])
        self.assertIn("committing", result["detail"])

    def test_trusted_faults_do_not_score(self):
        report = grade.grade("verifier_fault")
        self.assertEqual(report["outcome"], "verifier_error")
        self.assertIsNone(report["reward"])
        self.assertEqual(report["checks"][0]["id"], "verifier_integrity")

    def test_stale_evidence_does_not_score(self):
        stale = {"id": "old_test_suite", "passed": True, "detail": "Old evidence."}
        with patch.object(grade, "_check", return_value=stale):
            report = grade.grade("oracle")
        self.assertEqual(report["outcome"], "verifier_error")
        self.assertIsNone(report["reward"])

    def test_empty_verifier_does_not_score(self):
        with patch.object(grade, "CASES", ()):
            report = grade.grade("oracle")
        self.assertEqual(report["outcome"], "verifier_error")
        self.assertIsNone(report["reward"])

    def test_cli_returns_json(self):
        response = subprocess.run(
            [sys.executable, "-m", "eval_lane.grade", "--candidate", "alternate"],
            text=True, check=True, capture_output=True,
        )
        report = json.loads(response.stdout)
        self.assertEqual(report["candidate"], "alternate")
        self.assertEqual(report["task_revision"], grade.TASK_REVISION)
        self.assertEqual(report["outcome"], "pass")


if __name__ == "__main__":
    unittest.main()
