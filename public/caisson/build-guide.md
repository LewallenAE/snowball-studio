# Caisson: from a CSV repair task to a post-training checkpoint

One local Python project for all six **Applied AI & Post-Training** units. No Harbor, API keys, GPU, or model download required for the core lab. The learned model selects one of four CSV parsing recipes. It is a real, checkpointed policy, **not** an LLM, a complete GRPO implementation, or a benchmark of general coding ability.

## Choose your path

Start with the [RL Environment & Eval Engineering core reps](EVAL-DRILLS.md) for task authoring, deterministic grading, trace diagnosis, and paired reruns. This build guide supplies the packaging, worker and verification foundations they use. Unit 06 is the post-training extension.

## Before the first rep

Use Bash, WSL2, or a macOS terminal with Python 3.11–3.14 and SQLite support in that Python build. From a Snowball Studio checkout, enter `examples/caisson`. If you downloaded the ZIP, extract it and enter the extracted folder (the one containing `pyproject.toml`). None of these commands need a Studio account or database.

```bash
python3 --version
python3 -c 'import sqlite3; print(sqlite3.sqlite_version)'
python3 -m unittest discover -s tests -v
```

The supplied files are the complete worked example. First run it without edits. Then rebuild the files named below in a separate working branch. Start with the smallest operation from the unit card; type it, test it, then add the next one. For Boss evidence, paste the relevant code and the named test/output. Don't paste secrets, full production logs, or unrelated data.

## 01 · Reproduce the installed package

**Work in:** `pyproject.toml`, `uv.lock`, `caisson/__init__.py`, `caisson/__main__.py`.

Study how the project declares the package and CLI. `__init__.py` exports the verifier; `__main__.py` registers the two CLI commands. A scaffold alone supplies neither command. Starting from an empty copy, write the actual source before checking the lock. Run `uv lock` from that copy to create `uv.lock`; commit it. When using this reference, it already exists so don't regenerate it silently. Use uv 0.13.15 for the checked package configuration.

```bash
uv --version
uv sync --locked --no-editable
lab_root="$(pwd)"
(cd /tmp && "$lab_root/.venv/bin/caisson" preflight)
```

**Proof:** reports `"ok": true` and 32 fixtures even outside the checkout. `--locked` rejects missing/stale metadata; `--no-editable` checks the installed package. The build backend is pinned; the project has no runtime dependency downloads in its direct Python path.

## 02 · Give the verifier an actual job

**Work in:** `caisson/environment.py`, `tests/test_environment.py`.

1. Make a tiny CSV input and decide what two correct rows look like. First run one recipe and inspect the committed SQLite rows.
2. Add a second recipe that reads the delimiter incorrectly. It must not pass just because it returned cleanly; compare the actual sorted rows against the trusted fixture.
3. Add a no-op, reject malformed input, and deliberately change the fixture identity. The last case is a verifier error and has no numeric score. The policy sees numeric features extracted from the input, not expected SQL rows.
4. Pin the fixture revision and digest to the outcome. In the queue, the attempt identity is captured in addition to fixture identity.

```bash
python3 -m caisson preflight
python3 -m unittest discover -s tests -p test_environment.py -v
```

**Proof:** the Oracle recipe passes; wrong and no-op recipes fail; a verifier problem stays `null`, not 0. Training and held-out data have distinct IDs and contents. They share the same four recipe families, so the held-out result measures new data within this task family, not out-of-domain transfer.

## 03 · Stop cancellation from opening another slot

**Work in:** `caisson/capacity.py`, `tests/test_controls.py`, `Dockerfile`, `.dockerignore`.

1. Acquire one permit and offload a blocked trusted fixture to a thread. Cancel its *caller* while the test keeps the worker blocked.
2. Start caller B. Attach permit release to worker completion and shield the work task from the canceled await. Caller B only enters after the first worker returns.
3. The capacity helper is for finite, trusted fixture functions. A thread cannot be killed by canceling its Python await. Budget non-cooperative work with a separately managed process/VM, check termination, and don't release capacity while that work is still alive.

```bash
python3 -m unittest discover -s tests -p test_controls.py -v
```

**Optional container:** requires Docker separately. Run these from the Caisson folder. This image runs only bundled trusted fixtures; it is **not** a service for executing submitted Python. The tags below are version tags, not immutable digests; pin actual image digests for a production supply chain.

```bash
docker build -t caisson-lab:local .
docker run --rm --read-only --network none --cap-drop ALL \
  --security-opt no-new-privileges --pids-limit 64 --memory 128m --cpus 0.5 \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m caisson-lab:local preflight
```

## 04 · Resume a failed attempt without duplicate publication

**Work in:** `caisson/queue.py`, `tests/test_queue.py`.

1. Add an idempotent enqueue key and inspect the pending row. Claim the work in a short SQLite transaction, then evaluate outside it.
2. Pass the token from claim to completion. Require the current token when publishing. An old worker may still have computed, but must not publish over the replacement.
3. Stage an outcome in a child process and kill it before commit. Observe the missing result, then expire/reclaim the lease. Show one durable publication and both attempt records.

```bash
work="$(mktemp -d)"
python3 -m caisson.queue init --db "$work/queue.sqlite"
python3 -m caisson.queue enqueue --db "$work/queue.sqlite" --split heldout --task heldout-000 --action comma_header
python3 -m caisson.queue worker --db "$work/queue.sqlite"
python3 -m caisson.queue report --db "$work/queue.sqlite"
python3 -m caisson.queue demo --db "$work/crash.sqlite"
python3 -m unittest discover -s tests -p test_queue.py -v
```

**Proof:** demo sees exit 75, zero published after the crash, one result and two attempts after restart. Test coverage includes stale fencing, exhaustion, and infra outcomes. This is at-least-once computation with fenced publication, not exactly-once execution. SQLite keeps the lab single host; production multi-host deployments need an appropriate queue/store, job heartbeats and lease extension policy, reconciliation, budgets, and queue/error telemetry.

## 05 · Distinguish an abstention from a wrong answer

**Work in:** `caisson/judges.py`, `tests/test_controls.py`.

Start with a labeled pair. Ask for an ordering, swap inputs, and convert each vote back to a candidate identity. If they disagree, abstain. Count what was actually judged, and apply the trusted verifier after the preference judgment so unsupported positives can't bypass it.

```bash
python3 -m caisson judge
python3 -m unittest discover -s tests -p test_controls.py -v
```

**Proof:** position-only judge covers zero of four pairs; a consistent identity stub covers four. A verifier failure cannot be overridden, and an infra failure remains unscored. This lab is a calibration fixture, not measured accuracy of an LLM. To adapt it to a real reviewer, supply a versioned rubric and separate labeled human panel, capture disagreements, report coverage and confusion by task family, and route abstentions for review. Keep provider or student data out of your logs.

## 06 · Train a policy, resume, and compare on held-out work

**Work in:** `caisson/training.py`, `tests/test_training.py`.

1. Construct logits and use a stable softmax. Verify that zero weights give a uniform distribution; greedy tie-breaking gives a deterministic initial baseline.
2. On train tasks only, obtain one Oracle answer from the verifier and update the policy with supervised cross-entropy. Then sample a group from the current policy and update its log probabilities using reward minus a leave-one-out baseline. Do not turn an errored reward into zero. The group-relative and clipping cards are deeper reps, not a claim that this learner implements clipped GRPO.
3. Save the weights, update index, config, source and split identities. Resume with the same objective and random sequence; compare its saved state to an uninterrupted run.
4. Run all three policies on the same held-out tasks with the same budget. Count requested vs paired scored tasks and report individual wins and regressions. A tie is a good result when reported honestly.

```bash
mkdir -p runs
python3 -m caisson.training train --steps 12 --output runs/step-12.json
python3 -m caisson.training train --steps 24 --resume runs/step-12.json --output runs/step-24.json
python3 -m caisson.training compare --checkpoint runs/step-24.json --output runs/heldout.json
python3 -m json.tool runs/heldout.json
python3 -m unittest discover -s tests -p test_training.py -v
```

**Proof:** named tests verify weights changed and resume parity. The report includes three model snapshots, requested tasks, paired coverage, one fixed action per task, and actual deltas. A model with worse guarded metrics is not promoted. Do not tune against the held-out set; hold back a fresh split for another promotion decision.

## What the local run does not certify

It proves the engineering loop on a controlled problem, not productivity or accuracy at frontier scale. Real LLM post-training needs a pinned pretrained model and tokenizer, licensed/versioned data, token masks and generation budgets, a real optimizer with checkpointed state, consistent inference/training log-prob semantics, GPU profiling, and validation on a separate representative cohort. Public execution of arbitrary code would need a separately reviewed isolation and abuse design; do not expose this local runner as that service.
