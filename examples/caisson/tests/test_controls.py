import asyncio
import threading
import unittest

from caisson.__main__ import preflight
from caisson.capacity import FixtureCapacity
from caisson.judges import calibration_demo, compare_orders, gated_verdict


class ControlsTest(unittest.IsolatedAsyncioTestCase):
    async def test_cancel_does_not_reuse_live_worker_permit(self):
        capacity = FixtureCapacity(1)
        entered, release, second_entered = (threading.Event() for _ in range(3))

        def first():
            entered.set()
            if not release.wait(5):
                raise RuntimeError("test cleanup did not release worker")

        a = asyncio.create_task(capacity.run(first))
        try:
            self.assertTrue(await asyncio.to_thread(entered.wait, 2))
            a.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await a

            b = asyncio.create_task(capacity.run(second_entered.set))
            await asyncio.sleep(0)
            self.assertFalse(second_entered.is_set())
            self.assertFalse(b.done())
        finally:
            release.set()

        await asyncio.wait_for(b, 2)
        self.assertTrue(second_entered.is_set())

    def test_preflight_checks_every_recipe_case(self):
        result = preflight()
        self.assertTrue(result["ok"])
        self.assertGreater(result["fixtures_checked"], 0)

    def test_judge_abstains_and_cannot_override_verifier(self):
        self.assertIsNone(compare_orders(lambda _a, _b: "first", "a", "b"))
        self.assertIsNone(compare_orders(lambda _a, _b: "tie", "a", "b"))
        self.assertEqual(gated_verdict(True, "model_failure"), "fail")
        self.assertEqual(gated_verdict(True, "verifier_error"), "unscored")
        self.assertTrue(calibration_demo()["ok"])
