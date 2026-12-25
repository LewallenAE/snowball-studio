"""Offline judge-calibration fixture; no provider calls or LLM accuracy claims."""

from collections.abc import Callable
from typing import Literal

Vote = Literal["first", "second", "tie"]
Judge = Callable[[str, str], Vote]


def compare_orders(judge: Judge, left: str, right: str) -> str | None:
    """Return an original candidate ID only on agreement; otherwise abstain."""
    ab, ba = judge(left, right), judge(right, left)
    if (ab, ba) == ("first", "second"):
        return left
    if (ab, ba) == ("second", "first"):
        return right
    return None


def gated_verdict(judge_passed: bool, verifier_outcome: str) -> str:
    """Infra errors are unscored and only verified candidates can pass."""
    if verifier_outcome not in {"pass", "model_failure"}:
        return "unscored"
    return "pass" if judge_passed and verifier_outcome == "pass" else "fail"


def calibration_demo() -> dict:
    # Synthetic labeled pairs with the right answer on both sides.
    pairs = (
        ("case-a:complete", "case-a:wrong", "case-a:complete"),
        ("case-b:wrong", "case-b:complete", "case-b:complete"),
        ("case-c:complete", "case-c:wrong", "case-c:complete"),
        ("case-d:wrong", "case-d:complete", "case-d:complete"),
    )

    def calibrated(left: str, right: str) -> Vote:
        return "first" if left.endswith(":complete") else "second"

    def score(judge: Judge) -> dict:
        predictions = [(compare_orders(judge, a, b), expected) for a, b, expected in pairs]
        covered = sum(pred is not None for pred, _ in predictions)
        correct = sum(pred == expected for pred, expected in predictions)
        return {
            "total": len(pairs),
            "covered": covered,
            "coverage": covered / len(pairs),
            "correct": correct,
            "accuracy_when_not_abstaining": correct / covered if covered else None,
        }

    report = {
        "positional_stub": score(lambda _a, _b: "first"),
        "identity_stub": score(calibrated),
        "unsupported_pass": gated_verdict(True, "model_failure"),
        "verifier_error": gated_verdict(True, "verifier_error"),
        "synthetic_only": True,
    }
    return {"ok": (
        report["positional_stub"]["covered"] == 0
        and report["identity_stub"]["correct"] == len(pairs)
        and report["unsupported_pass"] == "fail"
        and report["verifier_error"] == "unscored"
    ), **report}
