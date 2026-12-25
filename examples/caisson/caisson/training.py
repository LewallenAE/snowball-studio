"""Train a tiny categorical repair policy on CPU; this is not an LLM trainer."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import random
import tempfile

from . import environment
from .environment import ACTIONS, FEATURE_COUNT, rollout, tasks

FORMAT_VERSION = 1
CONFIG = {
    "objective": "categorical-sft-and-reinforce-loo-v1",
    "seed": 724,
    "sft_epochs": 4,
    "sft_lr": 0.4,
    "group_size": 6,
    "reward_lr": 0.25,
}


def _digest(value):
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    ).hexdigest()


def datasets():
    """Check health and partition boundaries before fitting or reporting."""
    groups = {split: tasks(split) for split in ("train", "heldout")}
    seen = set()
    for split, examples in groups.items():
        if not examples:
            raise ValueError(f"empty {split} split")
        for task in examples:
            task_id = task["id"]
            if not isinstance(task_id, str) or not task_id or task_id in seen:
                raise ValueError("task IDs must be nonempty and unique across splits")
            seen.add(task_id)
            features(task)
    return groups


def identity(groups):
    return {
        "actions": list(ACTIONS),
        "features": FEATURE_COUNT,
        "environment_sha256": hashlib.sha256(Path(environment.__file__).read_bytes()).hexdigest(),
        "manifests": {split: _digest(examples) for split, examples in groups.items()},
    }


def features(task):
    raw = task["features"]
    if len(raw) != FEATURE_COUNT or not all(
        type(value) in (int, float) and math.isfinite(value) for value in raw
    ):
        raise ValueError("invalid feature vector")
    # Append a constant feature so each action can learn an intercept.
    return [*raw, 1.0]


def blank_policy():
    return [[0.0] * (FEATURE_COUNT + 1) for _ in ACTIONS]


def distribution(weights, x):
    logits = [math.fsum(w * value for w, value in zip(row, x, strict=True)) for row in weights]
    high = max(logits)
    exps = [math.exp(value - high) for value in logits]
    total = math.fsum(exps)
    return [value / total for value in exps]


def _gradient_step(weights, x, probs, coefficients, lr):
    """Ascent on the local log-policy objective."""
    scale = math.fsum(coefficients)
    return [
        [
            w + lr * (coefficients[i] - scale * probs[i]) * value
            for w, value in zip(row, x, strict=True)
        ]
        for i, row in enumerate(weights)
    ]


def _score(task, action):
    try:
        result = rollout(task, action)
    except (OSError, RuntimeError) as exc:
        return {"outcome": "verifier_error", "reward": None, "error": type(exc).__name__}
    expected = {"pass": 1, "model_failure": 0, "verifier_error": None}
    if (
        not isinstance(result, dict)
        or not isinstance(result.get("outcome"), str)
        or result["outcome"] not in expected
        or "reward" not in result
        or (result["reward"] is not None and type(result["reward"]) is not int)
        or result["reward"] != expected[result["outcome"]]
    ):
        raise RuntimeError("invalid verifier result; refuse to train or score")
    return result


def supervise(weights, examples):
    labels = []
    for task in examples:
        results = [_score(task, action) for action in ACTIONS]
        if any(r["outcome"] == "verifier_error" for r in results):
            raise RuntimeError(f"cannot create a supervised label: failed verifier for {task['id']}")
        winners = [i for i, r in enumerate(results) if r["outcome"] == "pass"]
        if len(winners) != 1:
            raise RuntimeError(f"expected one supervised target; found {len(winners)} for {task['id']}")
        labels.append((features(task), winners[0]))

    rng = random.Random(CONFIG["seed"])
    for _ in range(CONFIG["sft_epochs"]):
        rng.shuffle(labels)
        for x, target in labels:
            coefficients = [float(i == target) for i in range(len(ACTIONS))]
            weights = _gradient_step(
                weights, x, distribution(weights, x), coefficients, CONFIG["sft_lr"]
            )
    return weights


def reward_step(weights, examples, step):
    """On-policy REINFORCE with a per-sample leave-one-out group baseline."""
    rng = random.Random(CONFIG["seed"] + step + 1)
    task = rng.choice(examples)
    x = features(task)
    probs = distribution(weights, x)
    size = CONFIG["group_size"]
    choices = rng.choices(range(len(ACTIONS)), weights=probs, k=size)
    results = [_score(task, ACTIONS[i]) for i in choices]
    if any(result["outcome"] == "verifier_error" for result in results):
        # Skip the entire group rather than turning an infra error into zero
        # reward or choosing a different denominator. The run can be retried.
        raise RuntimeError(f"reward group {step} has a verifier error: {task['id']}")
    rewards = [result["reward"] for result in results]
    total = sum(rewards)
    coefficients = [0.0] * len(ACTIONS)
    for choice, reward in zip(choices, rewards, strict=True):
        advantage = reward - (total - reward) / (size - 1)
        coefficients[choice] += advantage / size
    return _gradient_step(weights, x, probs, coefficients, CONFIG["reward_lr"])


def _atomic_json(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=path.parent, delete=False
        ) as stream:
            tmp = Path(stream.name)
            json.dump(value, stream, indent=2, sort_keys=True, allow_nan=False)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, path)
        tmp = None
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def _load(path, expected_identity):
    state = json.loads(Path(path).read_text(encoding="utf-8"))
    if (
        not isinstance(state, dict)
        or state.get("format_version") != FORMAT_VERSION
        or state.get("config") != CONFIG
        or state.get("identity") != expected_identity
    ):
        raise ValueError("checkpoint version, settings, or dataset/verifier identity changed")
    if type(state.get("step")) is not int or state["step"] < 0:
        raise ValueError("invalid checkpoint step")
    for name in ("initial", "supervised", "weights"):
        weights = state.get(name)
        if not isinstance(weights, list) or len(weights) != len(ACTIONS) or any(
            not isinstance(row, list)
            or len(row) != FEATURE_COUNT + 1
            or any(type(w) not in (int, float) or not math.isfinite(w) for w in row)
            for row in weights
        ):
            raise ValueError(f"invalid checkpoint {name} weights")
    return state


def train(output, steps, resume=None):
    """Steps are an absolute rewarded-iteration target, not an increment."""
    if type(steps) is not int or steps < 0:
        raise ValueError("steps must be a nonnegative integer")
    groups = datasets()
    current_identity = identity(groups)
    if resume is None:
        initial = blank_policy()
        supervised = supervise(initial, groups["train"])
        state = {
            "format_version": FORMAT_VERSION,
            "config": CONFIG,
            "identity": current_identity,
            "step": 0,
            "initial": initial,
            "supervised": supervised,
            "weights": supervised,
        }
    else:
        state = _load(resume, current_identity)
    if steps < state["step"]:
        raise ValueError("--steps cannot precede the saved checkpoint step")

    # Persist the warm start or the last complete state before each update;
    # an interruption never exposes half-written weights.
    _atomic_json(output, state)
    for step in range(state["step"], steps):
        state["weights"] = reward_step(state["weights"], groups["train"], step)
        state["step"] = step + 1
        _atomic_json(output, state)
    return state


def compare(checkpoint):
    groups = datasets()
    state = _load(checkpoint, identity(groups))
    cohort = groups["heldout"]
    policies = {
        "initial": state["initial"],
        "supervised": state["supervised"],
        "checkpoint": state["weights"],
    }
    results = []
    for task in cohort:
        row = {"task_id": task["id"]}
        x = features(task)
        for name, weights in policies.items():
            probs = distribution(weights, x)
            action = ACTIONS[max(range(len(ACTIONS)), key=probs.__getitem__)]
            result = _score(task, action)
            row[name] = {
                **{
                    key: result[key]
                    for key in ("outcome", "reward", "reason", "fixture_sha256", "verifier_revision")
                    if key in result
                },
                "action": action,
            }
        results.append(row)
    paired = [
        row for row in results if all(row[name]["reward"] is not None for name in policies)
    ]
    rows = {
        name: {
            "passes": sum(row[name]["outcome"] == "pass" for row in results),
            "model_failures": sum(row[name]["outcome"] == "model_failure" for row in results),
            "verifier_errors": sum(row[name]["outcome"] == "verifier_error" for row in results),
            "paired_pass_rate": (
                math.fsum(row[name]["reward"] for row in paired) / len(paired)
                if paired else None
            ),
        }
        for name in policies
    }
    return {
        "checkpoint_step": state["step"],
        "heldout_manifest": state["identity"]["manifests"]["heldout"],
        "budget": {"actions_per_task_per_policy": 1, "decision": "greedy; ties use action order"},
        "requested_tasks": len(results),
        "paired_tasks": len(paired),
        "paired_coverage": len(paired) / len(results),
        "policies": rows,
        "paired_delta_checkpoint_vs_supervised": (
            math.fsum(row["checkpoint"]["reward"] - row["supervised"]["reward"] for row in paired)
            / len(paired) if paired else None
        ),
        "improved_task_ids": [
            row["task_id"] for row in paired
            if row["checkpoint"]["reward"] > row["supervised"]["reward"]
        ],
        "regressed_task_ids": [
            row["task_id"] for row in paired
            if row["checkpoint"]["reward"] < row["supervised"]["reward"]
        ],
        "task_results": results,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("train", help="warm start with supervised examples, then fit to rewards")
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--steps", type=int, required=True, help="total rewarded iterations, including resumed ones")
    p.add_argument("--resume", type=Path)
    p = sub.add_parser("compare", help="evaluate initial, supervised and saved policies on held-out tasks")
    p.add_argument("--checkpoint", type=Path, required=True)
    p.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "train":
            result = train(args.output, args.steps, args.resume)
            print(json.dumps({"step": result["step"], "checkpoint": str(args.output)}))
        else:
            if args.output is not None and args.output.resolve() == args.checkpoint.resolve():
                raise ValueError("comparison report must not overwrite the checkpoint")
            result = compare(args.checkpoint)
            if args.output is not None:
                _atomic_json(args.output, result)
            print(json.dumps(result, indent=2, sort_keys=True))
            if result["paired_tasks"] == 0:
                parser.exit(1, "no complete evaluation pairs\n")
    except (OSError, ValueError, RuntimeError) as exc:
        parser.exit(1, f"caisson: {exc}\n")


if __name__ == "__main__":
    main()
