from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from caisson import training


class TestTraining(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)

    def test_supervised_and_reward_updates_with_exact_resume(self):
        early = self.directory / "early.json"
        resumed = self.directory / "resumed.json"
        direct = self.directory / "direct.json"
        warm = training.train(early, 0)
        self.assertNotEqual(warm["initial"], warm["supervised"])
        self.assertEqual(warm["weights"], warm["supervised"])

        continued = training.train(resumed, 12, resume=early)
        self.assertNotEqual(continued["weights"], continued["supervised"])
        training.train(direct, 12)
        self.assertEqual(resumed.read_bytes(), direct.read_bytes())

    def test_fits_only_train_and_compares_same_heldout_tasks(self):
        fname = self.directory / "model.json"
        calls = []

        def track(task, action):
            calls.append(task["id"])
            return original(task, action)

        original = training.rollout
        groups = training.datasets()
        train_ids = {task["id"] for task in groups["train"]}
        heldout_ids = {task["id"] for task in groups["heldout"]}
        self.assertTrue(train_ids.isdisjoint(heldout_ids))

        with patch.object(training, "rollout", side_effect=track):
            training.train(fname, 2)
            self.assertEqual(set(calls), train_ids)
            calls.clear()
            report = training.compare(fname)
        self.assertEqual(report["paired_tasks"], len(heldout_ids))
        self.assertEqual(set(calls), heldout_ids)
        self.assertEqual(len(calls), len(heldout_ids) * 3)
        self.assertEqual(report["paired_coverage"], 1.0)
        self.assertEqual(
            {r["task_id"] for r in report["task_results"]},
            heldout_ids,
        )
        self.assertEqual(
            report["paired_delta_checkpoint_vs_supervised"],
            (len(report["improved_task_ids"]) - len(report["regressed_task_ids"]))
            / len(heldout_ids),
        )

    def test_verifier_error_never_becomes_negative_training_feedback_or_eval_pass(self):
        fname = self.directory / "model.json"
        training.train(fname, 0)
        original = fname.read_bytes()
        with patch.object(
            training, "rollout", return_value={"outcome": "verifier_error", "reward": None}
        ):
            with self.assertRaisesRegex(RuntimeError, "reward group"):
                training.train(fname, 1, resume=fname)
            self.assertEqual(fname.read_bytes(), original)

            report = training.compare(fname)
            self.assertEqual(report["paired_coverage"], 0)
            self.assertIsNone(report["paired_delta_checkpoint_vs_supervised"])
            for policy in report["policies"].values():
                self.assertEqual(policy["model_failures"], 0)
                self.assertEqual(policy["verifier_errors"], report["requested_tasks"])
                self.assertIsNone(policy["paired_pass_rate"])

    def test_resume_rejects_manifest_change(self):
        fname = self.directory / "model.json"
        training.train(fname, 0)
        original = fname.read_bytes()
        manifests = training.datasets()
        manifests["heldout"][0]["id"] += "-changed"
        with patch.object(training, "datasets", return_value=manifests):
            with self.assertRaisesRegex(ValueError, "identity changed"):
                training.train(fname, 1, resume=fname)
        self.assertEqual(fname.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
