const setup = [
  "cd examples/caisson  # skip this if you downloaded and opened the starter folder",
  "uv --version          # required for the installed package check",
  "uv sync --locked --no-editable",
  'lab_root="$(pwd)"',
  '(cd /tmp && "$lab_root/.venv/bin/caisson" preflight)',
].join("\n");

const queue = [
  'work="$(mktemp -d)"',
  'python3 -m caisson.queue init --db "$work/queue.sqlite"',
  'python3 -m caisson.queue enqueue --db "$work/queue.sqlite" --split heldout --task heldout-000 --action comma_header',
  'python3 -m caisson.queue worker --db "$work/queue.sqlite"',
  'python3 -m caisson.queue report --db "$work/queue.sqlite"',
  'python3 -m caisson.queue demo --db "$work/crash.sqlite"',
  'python3 -m unittest discover -s tests -p test_queue.py -v',
].join("\n");

const training = [
  "mkdir -p runs",
  "python3 -m caisson.training train --steps 12 --output runs/step-12.json",
  "python3 -m caisson.training train --steps 24 --resume runs/step-12.json --output runs/step-24.json",
  "python3 -m caisson.training compare --checkpoint runs/step-24.json --output runs/heldout.json",
  "python3 -m json.tool runs/heldout.json",
  "python3 -m unittest discover -s tests -p test_training.py -v",
].join("\n");

export const aiProject = [
  {
    title: "01 · Reproduce the package",
    files: ["pyproject.toml", "uv.lock", ".dockerignore", "Dockerfile", "caisson/__init__.py", "caisson/__main__.py"],
    build: "Set up the package and pin its build backend. Add the installed caisson entry point, then create the lock with uv lock before you lock-check the install. Watch why the complete project tree, not just a Dockerfile fragment, is the build input.",
    commands: setup,
    expected: "The installed caisson command reports ok=true and 32 preflight fixtures without importing from your checkout.",
  },
  {
    title: "02 · Make the verifier earn its score",
    files: ["caisson/environment.py", "tests/test_environment.py"],
    build: "Write a CSV fixture, take a candidate recipe, insert into SQLite, and independently compare the committed rows. Keep private fixture expectations out of the policy inputs. Add an Oracle case, a no-op, a malformed input, and a verifier fault.",
    commands: "python3 -m caisson preflight\npython3 -m unittest discover -s tests -p test_environment.py -v",
    expected: "One Oracle recipe passes per fixture. Wrong and no-op attempts fail; busted verification is unscored.",
  },
  {
    title: "03 · Keep capacity through cancellation",
    files: ["caisson/capacity.py", "tests/test_controls.py", "Dockerfile", ".dockerignore"],
    build: "Start with one permit. Block a known fixture, cancel its caller, and try a second. Move the permit release from caller exit to worker completion; the test should now pass. The optional container in the build guide is only for trusted fixtures, never submitted programs.",
    commands: "python3 -m unittest discover -s tests -p test_controls.py -v",
    expected: "The second operation cannot enter until the canceled caller’s worker actually finishes.",
  },
  {
    title: "04 · Recover a rollout without double-publishing",
    files: ["caisson/queue.py", "tests/test_queue.py", "caisson/environment.py"],
    build: "Enqueue the exact fixture and action, claim with a durable lease, run the verifier, and fence the result write. Kill a worker after it stages the result but before commit. The next worker must finish the same job.",
    commands: queue,
    expected: "The crash subprocess exits 75 and publishes zero results. Attempt 2 publishes exactly one; stale workers cannot overwrite it.",
  },
  {
    title: "05 · Calibrate a judge before trusting it",
    files: ["caisson/judges.py", "tests/test_controls.py"],
    build: "Score labeled pairs in both orders, map votes back to original candidate identity, and abstain when they disagree. Keep the trusted-verifier gate outside the judge. The examples use deterministic stubs, not a provider benchmark.",
    commands: "python3 -m caisson judge\npython3 -m unittest discover -s tests -p test_controls.py -v",
    expected: "The position-only judge abstains on all four pairs; no unsupported pass can override verified failure.",
  },
  {
    title: "06 · Train, resume, and compare",
    files: ["caisson/training.py", "tests/test_training.py", "caisson/environment.py"],
    build: "Fit an actual small CPU policy from verifier-derived demonstrations, then update it from sampled verifier rewards. Save and resume a checkpoint. Compare the initial, supervised, and reward-trained policies on one held-out manifest with the same decode budget. The CPU policy is categorical; the tensor and GRPO lessons are deeper drills, not claims about the implementation.",
    commands: training,
    expected: "The checkpoint resumes at step 24, and the report scores the same 16 paired tasks. Inspect improved and regressed IDs separately. A tie is a valid result.",
  },
] as const;
