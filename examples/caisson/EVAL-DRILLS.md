# Core lane: RL Environment & Eval Engineering

This is the main job-prep path. The six-unit Caisson build guide teaches the supporting package, runner, queue and training pieces. Do the reps here first; the small CPU trainer is a follow-on, not a requirement for environment/eval interview practice.

Run the commands from `examples/caisson`, or from the extracted `caisson` starter folder. Python 3.11–3.14 and its standard-library SQLite module are enough. The reference checks only known, reviewed candidate fixtures. Nothing runs a remote agent or executes a downloaded submission.

## Rep 1 · Predict the verdict before you run the test

Read [TASK.md](TASK.md). Start with an existing row `("a", 3)` and a batch `a,3`, `b,4`. The result should be 1 and the ledger should hold both rows. A correct integer return with wrong rows is not a pass. A dead verifier is not proof of a model mistake.

**Worked:** read `eval_lane/grade.py` and identify where it opens a fresh database, writes its own seed, and reads the committed rows. Run:

```bash
python3 -m eval_lane.grade --candidate oracle
python3 -m eval_lane.grade --candidate starter
python3 -m eval_lane.grade --candidate verifier_fault
```

**Cold rep:** make a new check that queries the database after a successful import. Predict the outcome for each built-in candidate. The Oracle earns 1, the unchanged candidate earns 0, and a verifier fault is unscored.

## Rep 2 · Grade behavior, not a particular patch

**Worked:** compare the two valid candidate files under `eval_lane/fixtures/`. One can insert rows as it goes and roll back; the other can validate a batch first. The ledger contract doesn't care. A plausible partial fix can return the right count on the first call but violate a retry or leave a partial write.

```bash
python3 -m eval_lane.grade --candidate alternate
python3 -m eval_lane.grade --candidate near_miss
python3 -m unittest discover -s tests -p test_eval_grade.py -v
```

**Cold rep:** add a second malformed or conflicting batch that occurs after a good new row. The verifier must check that the good row wasn't committed and that pre-existing data survives. Rerun both valid solutions before tightening any rubric. A new case should exercise an existing public requirement, not add a surprise.

## Rep 3 · Read the attempt, not just the score

**Worked:** find the first relevant event, e.g. the attempt never reached candidate execution. A fixture failure is infra, not evidence of a wrong solution. A correct patch rejected only for a choice the prompt did not require is a grader defect.

```bash
python3 -m eval_lane.review drill
python3 -m eval_lane.review key
```

Read the key only after recording a category and an evidence pointer for every prompt. The trace-classification prompts are **synthetic practice**, not benchmark results. There is also one actual blind coding-agent submission in the worked files. It saw the task contract, not the grader or reference solutions. Rerun its independent grade with `python3 -m eval_lane.grade --candidate blind_sample`. One successful attempt is evidence the task is solvable, not a measured pass rate.

**Real-agent rep:** download the candidate-only ZIP from Snowball Studio into a separate disposable workspace. It contains the task, an importer stub and one visible smoke test. If you are offline, assemble those three inputs from `TASK.md`, `eval_lane/fixtures/starter.py` (rename to `importer.py`), and `eval_lane/fixtures/public_smoke.py` (rename to `test_importer.py`). Do not give the agent the reference candidates, the grader, credentials, or unrelated files. Give it a time/tool budget and let it produce a patch and tests. Save a redacted trace and the task revision, candidate revision, and verdict/reason. Review the proposed diff before executing it; use your approved isolated environment for real executions. The trusted-fixture CLI intentionally does not run arbitrary agent submissions. If you can't verify a result, leave it unscored rather than inventing a score. Use `eval_lane/data/real-attempt.template.json` as a field guide. Set `sanitized` to true only after reviewing your copy, replace every placeholder (including scope, diagnosis and verdict), and create the output folder before saving:

```bash
mkdir -p runs
cp eval_lane/data/real-attempt.template.json runs/attempt.json
# Edit runs/attempt.json with actual observed evidence before running:
python3 -m eval_lane.review validate --input runs/attempt.json
```

## Rep 4 · Pin the comparison and rerun

**Worked:** hold the candidate and fixture fixed, replace a grader check that required the wrong thing, and rerun. The changed verdict isn't a model improvement.

```bash
python3 -m eval_lane.review compare --before eval_lane/data/before.json --after eval_lane/data/after.json
```

**Cold rep:** write down your prediction first. Change the prompt *or* the verifier, not both. For a grader-only comparison, keep the same task fixture and candidate revision and change only the grader revision. Track what went from pass to fail or vice versa. Report the original defect and new evidence. If you're changing the task prompt, keep the new task revision and run a fresh paired experiment rather than relabeling the old run.

## Core Boss evidence

Show the Oracle, alternative solution, unchanged/near-miss and unscored outcomes, one classified trace for the drill (use a real agent run for the portfolio sample, not a synthetic trace), and one reproducible paired rerun with the candidate frozen. Defend what the verifier checks, what it deliberately does not check, and which failures you exclude from the model pass-rate denominator while still reporting their count.

**Repeat:** use the same moves on another behavior in this repository: a duplicate-key retry after a lost response, then a rollback problem with good rows before the first bad row. Only change one constraint per rep. The job skill is a rigorous task, fair verifier, trace diagnosis, and trustworthy rerun, not just producing a number.
