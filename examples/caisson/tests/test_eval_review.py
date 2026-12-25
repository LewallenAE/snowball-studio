from copy import deepcopy
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from eval_lane import review


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.before = review.read_json(review.DATA / "before.json")
        self.after = review.read_json(review.DATA / "after.json")

    def test_synthetic_pair_changes_only_verifier(self):
        result = review.compare(self.before, self.after)
        self.assertTrue(result["controls_match"])
        self.assertEqual(result["change"]["component"], "verifier")
        self.assertEqual(result["before"]["outcome"], {"status": "unscored", "score": None})
        self.assertEqual(result["after"]["outcome"], {"status": "pass", "score": 1})

    def test_controlled_rerun_rejects_changed_candidate_task_or_budget(self):
        for field, replacement in {
            "solution_sha256": "0" * 64,
            "fixture_sha256": "0" * 64,
            "task_id": "different-task",
            "attempt_id": "different-attempt",
            "budget": {"max_steps": 10, "timeout_seconds": 30},
        }.items():
            with self.subTest(field=field):
                after = deepcopy(self.after)
                after[field] = replacement
                with self.assertRaisesRegex(review.InvalidTrace, field):
                    review.compare(self.before, after)

    def test_controlled_rerun_rejects_unannotated_or_multi_change(self):
        after = deepcopy(self.after)
        after["revisions"]["runner"] = "runner-v2"
        with self.assertRaisesRegex(review.InvalidTrace, "exactly"):
            review.compare(self.before, after)
        with self.assertRaisesRegex(review.InvalidTrace, "annotate"):
            review.compare(self.before, {**self.after, "change": None})

    def test_rerun_needs_distinct_execution_id(self):
        after = {**self.after, "run_id": self.before["run_id"]}
        with self.assertRaisesRegex(review.InvalidTrace, "separate run_id"):
            review.compare(self.before, after)

    def test_diagnosis_must_reference_existing_events(self):
        self.after["diagnosis"]["evidence"].append("absent")
        with self.assertRaisesRegex(review.InvalidTrace, "evidence"):
            review.validate(self.after)

    def test_score_alone_cannot_classify_trace(self):
        fixture = review.read_json(review.DATA / "drills.json")
        self.assertEqual({c["category"] for c in fixture["cases"]}, set(review.CATEGORIES))
        with redirect_stdout(StringIO()) as capture:
            review.drill()
        drill_text = capture.getvalue()
        self.assertEqual(drill_text.count("Answer:"), 1)
        self.assertEqual(drill_text.count("Your answer:"), 5)
        with redirect_stdout(StringIO()) as capture:
            review.drill(show_key=True)
        self.assertEqual(capture.getvalue().count("Answer:"), 6)
        self.assertIn("Answer: agent_mistake", capture.getvalue())

    def test_manual_receipt_requires_explicit_sanitization(self):
        report = {**self.after, "kind": "manual", "sanitized": False}
        with self.assertRaisesRegex(review.InvalidTrace, "sensitive data"):
            review.validate(report)
        review.validate({**report, "sanitized": True})

    def test_malformed_json_and_boolean_score_are_rejected(self):
        with TemporaryDirectory() as d:
            path = Path(d) / "duplicate.json"
            path.write_text('{"x":1,"x":2}', encoding="utf-8")
            with self.assertRaisesRegex(review.InvalidTrace, "duplicate"):
                review.read_json(path)
        self.after["outcome"]["score"] = True
        with self.assertRaisesRegex(review.InvalidTrace, "pass scores"):
            review.validate(self.after)
