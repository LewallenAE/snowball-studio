"""Small runnable entry points for the authored lab."""

import argparse
import json

from .environment import ACTIONS, rollout, tasks
from .judges import calibration_demo


def preflight():
    examples = tasks("train")
    checks = []
    for task in examples:
        results = [rollout(task, action) for action in ACTIONS]
        nop = rollout(task, "noop")
        checks.append({
            "task": task["id"],
            "oracle_passes": sum(r["outcome"] == "pass" for r in results),
            "wrong_recipes": sum(r["outcome"] == "model_failure" for r in results),
            "noop": nop["outcome"],
        })
    good = all(
        c["oracle_passes"] == 1 and c["wrong_recipes"] == len(ACTIONS) - 1
        and c["noop"] == "model_failure" for c in checks
    )
    return {"ok": bool(checks) and good, "fixtures_checked": len(checks), "checks": checks}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["preflight", "judge"])
    args = parser.parse_args()
    result = preflight() if args.command == "preflight" else calibration_demo()
    print(json.dumps(result, indent=2, allow_nan=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
