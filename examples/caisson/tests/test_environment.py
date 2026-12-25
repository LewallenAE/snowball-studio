import copy
import sqlite3
import unittest
from unittest.mock import patch

from caisson.environment import ACTIONS, FEATURE_COUNT, rollout, tasks


class EnvironmentTest(unittest.TestCase):
    def test_oracle_is_unique_and_returns_trusted_run_evidence(self):
        for split in ("train", "heldout"):
            for fixture in tasks(split):
                trials = [rollout(fixture, action) for action in ACTIONS]
                winners = [trial for trial in trials if trial["outcome"] == "pass"]
                self.assertEqual(len(winners), 1, fixture["id"])
                result = winners[0]
                self.assertEqual(result["reward"], 1)
                self.assertEqual(result["actual_row_count"], len(fixture["expected_rows"]))
                self.assertEqual(result["fixture_sha256"], fixture["fixture_sha256"])
                self.assertEqual(result["steps"][-1], "trusted_sqlite_rows_compared")
                self.assertTrue(all(t["reward"] in (0, 1) for t in trials))

    def test_noop_and_unknown_recipe_do_not_pass(self):
        fixture = tasks("train")[0]
        self.assertEqual(rollout(fixture, "noop")["reward"], 0)
        result = rollout(fixture, "made-up-recipe")
        self.assertEqual(result["outcome"], "model_failure")
        self.assertEqual(result["reason"], "invalid_recipe")

    def test_corrupt_fixture_is_unscored(self):
        fixture = copy.deepcopy(tasks("heldout")[0])
        fixture["csv"] += "untrusted change"
        result = rollout(fixture, ACTIONS[0])
        self.assertEqual(result["outcome"], "verifier_error")
        self.assertIsNone(result["reward"])

    def test_sqlite_failure_is_unscored(self):
        with patch("caisson.environment.sqlite3.connect", side_effect=sqlite3.OperationalError):
            result = rollout(tasks("train")[0], ACTIONS[0])
        self.assertEqual(result["outcome"], "verifier_error")
        self.assertIsNone(result["reward"])

    def test_splits_are_replayable_distinct_and_balanced(self):
        train, heldout = tasks("train"), tasks("heldout")
        self.assertEqual(train, tasks("train"))
        self.assertTrue({t["id"] for t in train}.isdisjoint(t["id"] for t in heldout))
        self.assertTrue({t["csv"] for t in train}.isdisjoint(t["csv"] for t in heldout))
        for fixtures in (train, heldout):
            wins = [sum(rollout(t, a)["reward"] == 1 for t in fixtures) for a in ACTIONS]
            self.assertEqual(wins, [len(fixtures) // len(ACTIONS)] * len(ACTIONS))
            self.assertTrue(all(len(t["features"]) == FEATURE_COUNT for t in fixtures))

    def test_wrong_field_separator_is_rejected(self):
        result = rollout(tasks("train")[0], "semicolon_header")
        self.assertEqual(result["outcome"], "model_failure")
        self.assertEqual(result["reason"], "candidate_import_rejected")

    def test_file_unknown_split_fails_early(self):
        with self.assertRaises(ValueError):
            tasks("dev")


if __name__ == "__main__":
    unittest.main()
