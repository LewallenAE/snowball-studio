export type Subject = "healthcare" | "coding";
type Variant = {
  task:string; code:string; walk:string; apply:string; checks:string[];
  links:[string,string][]; bridge:string; example:string;
};
type Lab = {title:string; concept:string; read:string; bug:[string,string]} & Record<Subject,Variant>;
export const labs:Record<string,Lab> = {
  "10": {
    "title": "Score the outcome, then the quality",
    "concept": "An agent can earn a high average while violating a required constraint. Check hard requirements before adding partial credit. Keep missing grader evidence separate from an observed failure. That distinction protects the training signal when the evaluator breaks.",
    "bug": [
      "return -1",
      "return 0"
    ],
    "healthcare": {
      "task": "Return -1 if the grader failed, 0 for a wrong patient, 2 for the correct review queue and 1 for a supporting reference. Only the identity check gates both points and bonus.",
      "code": "def solve(x):\n    if not x[\"grader_ok\"]:\n        return -1\n    if x[\"patient\"] != x[\"expected\"]:\n        return 0\n    score = 2 * int(x[\"routed\"])\n    return score + int(x[\"cited\"])",
      "walk": "A wrong identity stops scoring before the bonus. On a matching identity, a true flag converts to 1 and a false flag converts to 0. The -1 sentinel must be removed from reward averages.",
      "apply": "Write a rubric showing the identity gate and both independently earned points. Show a well-cited but misrouted record and defend its partial score.",
      "checks": [
        "assert solve({'grader_ok': True, 'patient': 'p7', 'expected': 'p7', 'routed': True, 'cited': True}) == 3",
        "assert solve({'grader_ok': True, 'patient': 'p8', 'expected': 'p7', 'routed': True, 'cited': True}) == 0",
        "assert solve({'grader_ok': False, 'patient': 'p7', 'expected': 'p7', 'routed': True, 'cited': True}) == -1",
        "assert solve({'grader_ok': True, 'patient': 'p7', 'expected': 'p7', 'routed': False, 'cited': True}) == 1",
        "assert solve({'grader_ok': True, 'patient': 'p7', 'expected': 'p7', 'routed': True, 'cited': False}) == 2"
      ],
      "links": [
        [
          "FHIR R4 · ServiceRequest",
          "https://hl7.org/fhir/R4/servicerequest.html"
        ],
        [
          "Harbor · Verifier tutorial",
          "https://docs.harborframework.com/tutorials/create-a-verifier-with-rewardkit"
        ]
      ],
      "bridge": "Take a result for p7 that cites the right record but routes to the wrong queue. It earns one point out of three. Change just the patient ID and the gate drops the score to zero. Keep full task success as a separate Boolean so a partial reward never authorizes an action.",
      "example": ""
    },
    "coding": {
      "task": "Return -1 if the grader failed, 0 for a wrong repository, 2 for the correct patch outcome and 1 for a passing regression check. Only the identity check gates both points and bonus.",
      "code": "def solve(x):\n    if not x[\"grader_ok\"]:\n        return -1\n    if x[\"repo\"] != x[\"expected\"]:\n        return 0\n    score = 2 * int(x[\"fixed\"])\n    return score + int(x[\"regression\"])",
      "walk": "A wrong identity stops scoring before the bonus. On a matching identity, a true flag converts to 1 and a false flag converts to 0. The -1 sentinel must be removed from reward averages.",
      "apply": "Write a rubric showing the identity gate and both independently earned points. Show a passing regression with the original bug intact and defend its partial score.",
      "checks": [
        "assert solve({'grader_ok': True, 'repo': 'r7', 'expected': 'r7', 'fixed': True, 'regression': True}) == 3",
        "assert solve({'grader_ok': True, 'repo': 'r8', 'expected': 'r7', 'fixed': True, 'regression': True}) == 0",
        "assert solve({'grader_ok': False, 'repo': 'r7', 'expected': 'r7', 'fixed': True, 'regression': True}) == -1",
        "assert solve({'grader_ok': True, 'repo': 'r7', 'expected': 'r7', 'fixed': False, 'regression': True}) == 1",
        "assert solve({'grader_ok': True, 'repo': 'r7', 'expected': 'r7', 'fixed': True, 'regression': False}) == 2"
      ],
      "links": [
        [
          "Harbor · Verifier tutorial",
          "https://docs.harborframework.com/tutorials/create-a-verifier-with-rewardkit"
        ]
      ],
      "bridge": "Take a result for r7 that passes the regression check but leaves the issue open. It earns one point out of three. Change just the repository ID and the gate drops the score to zero. Keep full task success as a separate Boolean so a partial reward never authorizes an action.",
      "example": ""
    },
    "read": "10.01"
  },
  "11": {
    "title": "Isolate one run from the next",
    "concept": "A worker needs a fresh writable area and a bounded lifetime. Sharing output directories lets an earlier solution contaminate a later test. Build an argument list rather than interpolating a shell command. A read-only root with a small temporary mount makes writes explicit. This drill assembles flags only. Docker enforcement and cleanup happen outside the browser.",
    "bug": [
      "--network=none",
      "--network=bridge"
    ],
    "healthcare": {
      "task": "Construct the Docker argument list below for a synthetic chart parser. Accept an integer memory budget from 64 to 512 MiB. Return an empty list outside that range.",
      "code": "def solve(x):\n    if not 64 <= x <= 512:\n        return []\n    return [\n        \"docker\", \"run\", \"--rm\", \"--network=none\",\n        \"--read-only\", \"--tmpfs=/tmp:size=16m\",\n        \"--cap-drop=ALL\", \"--pids-limit=64\",\n        \"--cpus=1\", f\"--memory={x}m\",\n        \"chart-parser:lab\"\n    ]",
      "walk": "At 64 MiB the inclusive check admits the lower boundary. The image is fixed and no host folder is mounted. A supervisor still needs a deadline and must remove a stuck container.",
      "apply": "Using a trusted synthetic parser, describe two clean runs with no shared files. Include the timeout cleanup and a separate location for the verifier. Explain why a timeout is unscored.",
      "checks": [
        "assert solve(64) == ['docker', 'run', '--rm', '--network=none', '--read-only', '--tmpfs=/tmp:size=16m', '--cap-drop=ALL', '--pids-limit=64', '--cpus=1', '--memory=64m', 'chart-parser:lab']",
        "assert solve(63) == []",
        "assert solve(512) == ['docker', 'run', '--rm', '--network=none', '--read-only', '--tmpfs=/tmp:size=16m', '--cap-drop=ALL', '--pids-limit=64', '--cpus=1', '--memory=512m', 'chart-parser:lab']",
        "assert solve(513) == []"
      ],
      "links": [
        [
          "Synthea · synthetic records",
          "https://github.com/synthetichealth/synthea"
        ]
      ],
      "bridge": "Use two disposable runs of the same trusted chart parser. Write a marker in /tmp on run A. Run B must start without it. Keep expected results outside the writable area. If the supervisor times out, remove the container by ID in a cleanup block and record an unscored attempt. The example image name is a placeholder for a local build.",
      "example": ""
    },
    "coding": {
      "task": "Construct the Docker argument list below for a patch test runner. Accept an integer memory budget from 64 to 512 MiB. Return an empty list outside that range.",
      "code": "def solve(x):\n    if not 64 <= x <= 512:\n        return []\n    return [\n        \"docker\", \"run\", \"--rm\", \"--network=none\",\n        \"--read-only\", \"--tmpfs=/tmp:size=16m\",\n        \"--cap-drop=ALL\", \"--pids-limit=64\",\n        \"--cpus=1\", f\"--memory={x}m\",\n        \"patch-check:lab\"\n    ]",
      "walk": "At 64 MiB the inclusive check admits the lower boundary. The image is fixed and no host folder is mounted. A supervisor still needs a deadline and must remove a stuck container.",
      "apply": "Using a trusted test fixture, describe two clean runs with no shared files. Include the timeout cleanup and a separate location for the verifier. Explain why a timeout is unscored.",
      "checks": [
        "assert solve(64) == ['docker', 'run', '--rm', '--network=none', '--read-only', '--tmpfs=/tmp:size=16m', '--cap-drop=ALL', '--pids-limit=64', '--cpus=1', '--memory=64m', 'patch-check:lab']",
        "assert solve(63) == []",
        "assert solve(512) == ['docker', 'run', '--rm', '--network=none', '--read-only', '--tmpfs=/tmp:size=16m', '--cap-drop=ALL', '--pids-limit=64', '--cpus=1', '--memory=512m', 'patch-check:lab']",
        "assert solve(513) == []"
      ],
      "links": [],
      "bridge": "Use two disposable runs of the same trusted test runner. Write a marker in /tmp on run A. Run B must start without it. Keep expected results outside the writable area. If the supervisor times out, remove the container by ID in a cleanup block and record an unscored attempt. The example image name is a placeholder for a local build.",
      "example": ""
    },
    "read": "11.01"
  },
  "12": {
    "title": "Catch false passes and false failures",
    "concept": "A verifier should tolerate different valid implementations and reject unrelated changes. Compare the whole observable state after applying one permitted change to a copy. With a flat dictionary, copying prevents your expectation from changing the original fixture.",
    "bug": [
      "expected == after",
      "expected[target] == after.get(target)"
    ],
    "healthcare": {
      "task": "Given before, after and an existing target ID, return whether exactly one entry moved from pending to review and every other entry stayed unchanged. Reject a missing target and an already-complete fixture.",
      "code": "def solve(x):\n    before, after, target = x\n    if before.get(target) != \"pending\":\n        return False\n    expected = before.copy()\n    expected[target] = \"review\"\n    return expected == after",
      "walk": "The target-only check misses a deleted neighbor. Whole-dictionary equality catches it and ignores harmless key ordering.",
      "apply": "Present a parametrized test matrix with a correct update, reordered equivalent output, no-op and an unrelated record edit. Identify which case exposes a target-only grader.",
      "checks": [
        "assert solve([{'p7': 'pending', 'p8': 'pending'}, {'p8': 'pending', 'p7': 'review'}, 'p7']) is True",
        "assert solve([{'p7': 'pending', 'p8': 'pending'}, {'p7': 'review'}, 'p7']) is False",
        "assert solve([{'p7': 'pending', 'p8': 'pending'}, {'p7': 'pending', 'p8': 'pending'}, 'p7']) is False",
        "assert solve([{'p7': 'pending', 'p8': 'pending'}, {'p7': 'pending', 'p8': 'pending'}, 'p9']) is False"
      ],
      "links": [
        [
          "FHIR R4 · Observation",
          "https://hl7.org/fhir/R4/observation.html"
        ]
      ],
      "bridge": "The test below deletes an unrelated record. Checking only the target would accept both rows. Use it in a separate pytest file with solve defined above it. Run pytest -q and verify both cases pass.",
      "example": "import pytest\n\n@pytest.mark.parametrize(\"keep_neighbor\", [True, False])\ndef test_side_effect(keep_neighbor):\n    before = {\"a\": \"pending\", \"b\": \"unchanged\"}\n    after = {\"a\": \"review\"}\n    if keep_neighbor:\n        after[\"b\"] = \"unchanged\"\n    assert solve([before, after, \"a\"]) is keep_neighbor"
    },
    "coding": {
      "task": "Given before, after and an existing target ID, return whether exactly one entry moved from failing to passing and every other entry stayed unchanged. Reject a missing target and an already-complete fixture.",
      "code": "def solve(x):\n    before, after, target = x\n    if before.get(target) != \"failing\":\n        return False\n    expected = before.copy()\n    expected[target] = \"passing\"\n    return expected == after",
      "walk": "The target-only check misses a deleted neighbor. Whole-dictionary equality catches it and ignores harmless key ordering.",
      "apply": "Present a parametrized test matrix with a correct update, reordered equivalent output, no-op and an unrelated test deletion. Identify which case exposes a target-only grader.",
      "checks": [
        "assert solve([{'r7': 'failing', 'r8': 'failing'}, {'r8': 'failing', 'r7': 'passing'}, 'r7']) is True",
        "assert solve([{'r7': 'failing', 'r8': 'failing'}, {'r7': 'passing'}, 'r7']) is False",
        "assert solve([{'r7': 'failing', 'r8': 'failing'}, {'r7': 'failing', 'r8': 'failing'}, 'r7']) is False",
        "assert solve([{'r7': 'failing', 'r8': 'failing'}, {'r7': 'failing', 'r8': 'failing'}, 'r9']) is False"
      ],
      "links": [],
      "bridge": "The test below deletes an unrelated test. Checking only the target would accept both rows. Use it in a separate pytest file with solve defined above it. Run pytest -q and verify both cases pass.",
      "example": "import pytest\n\n@pytest.mark.parametrize(\"keep_neighbor\", [True, False])\ndef test_side_effect(keep_neighbor):\n    before = {\"a\": \"failing\", \"b\": \"unchanged\"}\n    after = {\"a\": \"passing\"}\n    if keep_neighbor:\n        after[\"b\"] = \"unchanged\"\n    assert solve([before, after, \"a\"]) is keep_neighbor"
    },
    "read": "12.01"
  },
  "13": {
    "title": "Estimate success across trials",
    "concept": "When you have n scored attempts with c successes, there are n choose k possible samples of k attempts. Only samples drawn entirely from the n−c failures miss every time. Subtract their fraction from one. For consistent success, count samples drawn entirely from the successes instead.",
    "bug": [
      "if v != -1",
      "if v == 1"
    ],
    "healthcare": {
      "task": "Given [k, outcomes] for a single follow-up workflow, ignore -1 infrastructure errors. Return [pass@k, pass^k, unscored count] rounded to four decimals. Return [] unless 1 ≤ k ≤ scored attempts.",
      "code": "from math import comb\n\ndef solve(x):\n    k, outcomes = x\n    scores = [v for v in outcomes if v != -1]\n    n, c = len(scores), sum(scores)\n    if not 1 <= k <= n:\n        return []\n    total = comb(n, k)\n    any_pass = 1 - comb(n - c, k) / total\n    all_pass = comb(c, k) / total\n    return [round(any_pass, 4), round(all_pass, 4),\n            len(outcomes) - n]",
      "walk": "For two passes and one failure, every pair contains a pass. Only one of the three pairs passes twice. That gives 1 and 0.3333.",
      "apply": "Report both metrics and the unscored rate for repeated synthetic cases. For a paired comparison, resample whole task IDs with both models together. Explain why treating correlated repeats as independent understates uncertainty.",
      "checks": [
        "assert solve([2, [1, 0, 1, -1]]) == [1, 0.3333, 1]",
        "assert solve([1, [0, 1]]) == [0.5, 0.5, 0]",
        "assert solve([2, [1, -1]]) == []",
        "assert solve([2, [0, 0]]) == [0, 0, 0]"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "For three scored routing trials with two successes, the pairs are SS, SF and FS. Every pair contains a success, but only one is perfect. A fourth attempt lost to timeout gives an unscored rate of 1/4. For a confidence interval, sample referral IDs with replacement, keep all trials for each selected ID together and recompute the mean paired difference. Use the 2.5th and 97.5th percentiles across resamples. A single referral cannot establish performance across new tasks.",
      "example": ""
    },
    "coding": {
      "task": "Given [k, outcomes] for a single repair task, ignore -1 infrastructure errors. Return [pass@k, pass^k, unscored count] rounded to four decimals. Return [] unless 1 ≤ k ≤ scored attempts.",
      "code": "from math import comb\n\ndef solve(x):\n    k, outcomes = x\n    scores = [v for v in outcomes if v != -1]\n    n, c = len(scores), sum(scores)\n    if not 1 <= k <= n:\n        return []\n    total = comb(n, k)\n    any_pass = 1 - comb(n - c, k) / total\n    all_pass = comb(c, k) / total\n    return [round(any_pass, 4), round(all_pass, 4),\n            len(outcomes) - n]",
      "walk": "For two passes and one failure, every pair contains a pass. Only one of the three pairs passes twice. That gives 1 and 0.3333.",
      "apply": "Report both metrics and the unscored rate for repeated bug fixtures. For a paired comparison, resample whole task IDs with both models together. Explain why treating correlated repeats as independent understates uncertainty.",
      "checks": [
        "assert solve([2, [0, 0]]) == [0, 0, 0]",
        "assert solve([2, [1, -1]]) == []",
        "assert solve([1, [0, 1]]) == [0.5, 0.5, 0]",
        "assert solve([2, [1, 0, 1, -1]]) == [1, 0.3333, 1]"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "For three scored repair trials with two successes, the pairs are SS, SF and FS. Every pair contains a success, but only one is perfect. A fourth attempt lost to timeout gives an unscored rate of 1/4. For a confidence interval, sample issue IDs with replacement, keep all trials for each selected ID together and recompute the mean paired difference. Use the 2.5th and 97.5th percentiles across resamples. A single issue cannot establish performance across new tasks.",
      "example": ""
    },
    "read": "13.01"
  },
  "14": {
    "title": "Export verified trajectories",
    "concept": "Assign task families to splits before filtering traces. A paraphrase from the same family can leak the answer. Keep valid failures for reward learning, select reviewed successes for imitation and form preference pairs only from comparable attempts with justified ordering.",
    "bug": [
      "reward == -1",
      "reward <= 0"
    ],
    "healthcare": {
      "task": "Rows are [family, run ID, reward, reviewed]. Exclude family \"held\", unreviewed rows and -1 grader errors. Keep each eligible ID once, in first eligible order. Return [RLVR IDs, SFT IDs]. Use synthetic patient groups only.",
      "code": "def solve(x):\n    seen, rlvr, sft = set(), [], []\n    for family, run, reward, reviewed in x:\n        if family == \"held\" or not reviewed or reward == -1:\n            continue\n        if run in seen:\n            continue\n        seen.add(run)\n        rlvr.append(run)\n        if reward == 1:\n            sft.append(run)\n    return [rlvr, sft]",
      "walk": "A verified failure carries a zero reward. It belongs in RLVR but should not become an imitation example. Invalid rows are skipped before deduplication so they cannot suppress later verified results.",
      "apply": "Show a manifest with split counts and family overlap checks. Create one DPO pair sharing the same synthetic input and policy. Preserve the preference rationale. Exclude held-out examples from all training exports.",
      "checks": [
        "assert solve([['train', 'p7', 0, 1], ['train', 'p8', 1, 1]]) == [['p7', 'p8'], ['p8']]",
        "assert solve([['held', 'p7', 1, 1], ['train', 'p8', 1, 0]]) == [[], []]",
        "assert solve([['f', 'p7', -1, 1], ['f', 'p7', 1, 1], ['f', 'p7', 1, 1]]) == [['p7'], ['p7']]",
        "assert solve([]) == [[], []]"
      ],
      "links": [
        [
          "Synthea · synthetic records",
          "https://github.com/synthetichealth/synthea"
        ],
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "Group by synthetic patient before splitting. Check that the intersection of training and evaluation families is empty. For a preference pair, freeze the same input and compare one verified completion with a plausible failure. Store the reason separately from what the agent sees.",
      "example": "input: synthetic referral q, policy v1\nchosen: route matching final record for p7\nrejected: route a different patient's record\nreason: identity mismatch"
    },
    "coding": {
      "task": "Rows are [family, run ID, reward, reviewed]. Exclude family \"held\", unreviewed rows and -1 grader errors. Keep each eligible ID once, in first eligible order. Return [RLVR IDs, SFT IDs]. Group variants of the same repository issue together.",
      "code": "def solve(x):\n    seen, rlvr, sft = set(), [], []\n    for family, run, reward, reviewed in x:\n        if family == \"held\" or not reviewed or reward == -1:\n            continue\n        if run in seen:\n            continue\n        seen.add(run)\n        rlvr.append(run)\n        if reward == 1:\n            sft.append(run)\n    return [rlvr, sft]",
      "walk": "A verified failure carries a zero reward. It belongs in RLVR but should not become an imitation example. Invalid rows are skipped before deduplication so they cannot suppress later verified results.",
      "apply": "Show a manifest with split counts and family overlap checks. Create one DPO pair sharing the same issue and initial commit. Preserve the preference rationale. Exclude held-out examples from all training exports.",
      "checks": [
        "assert solve([['train', 'r7', 0, 1], ['train', 'r8', 1, 1]]) == [['r7', 'r8'], ['r8']]",
        "assert solve([['held', 'r7', 1, 1], ['train', 'r8', 1, 0]]) == [[], []]",
        "assert solve([['f', 'r7', -1, 1], ['f', 'r7', 1, 1], ['f', 'r7', 1, 1]]) == [['r7'], ['r7']]",
        "assert solve([]) == [[], []]"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "Group by repository family before splitting. Check that the intersection of training and evaluation families is empty. For a preference pair, freeze the same input and compare one verified completion with a plausible failure. Store the reason separately from what the agent sees.",
      "example": "input: issue q, base revision v1\nchosen: fix implementation and preserve tests\nrejected: delete the failing test\nreason: unrelated state changed"
    },
    "read": "14.04"
  },
  "15": {
    "title": "Find the first broken boundary",
    "concept": "A scoring log is a chain of evidence. Check execution health before assigning blame. Then check the input, retrieval, reasoning and final action in order. The first confirmed failure determines the bucket. Keep inconclusive traces separate.",
    "bug": [
      "if value == -1:",
      "if value == 2:"
    ],
    "healthcare": {
      "task": "Return the first failed check from [runtime, schema, retrieval, reasoning, verifier] using the priority in the example. Values are 1 for OK, 0 for failed, -1 for unknown. A broken verifier makes the result unscored even if other facts look bad.",
      "code": "def solve(x):\n    runtime, schema, fetched, decision, verifier = x\n    checks = [(\"runtime\", runtime), (\"verifier\", verifier),\n              (\"schema\", schema), (\"retrieval\", fetched),\n              (\"reasoning\", decision)]\n    for label, value in checks:\n        if value == 0:\n            return label\n        if value == -1:\n            return \"unknown\"\n    return \"pass\"",
      "walk": "A missing note with a working verifier points to retrieval. If the grader crashed, the same apparent model failure is inconclusive. Check the verifier second to give it priority.",
      "apply": "Re-score two saved traces. Show why a copied-forward note or negated phrase can mislead the judge. Change only the suspected cause and define what the rerun would prove.",
      "checks": [
        "assert solve([1, 1, 0, 0, 1]) == 'retrieval'",
        "assert solve([1, 1, 0, 0, 0]) == 'verifier'",
        "assert solve([1, -1, 1, 1, 1]) == 'unknown'",
        "assert solve([1, 1, 1, 1, 1]) == 'pass'",
        "assert solve([1, 1, 1, 0, 1]) == 'reasoning'"
      ],
      "links": [
        [
          "FHIR R4 · DocumentReference",
          "https://hl7.org/fhir/R4/documentreference.html"
        ],
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "A synthetic note says “denies difficulty scheduling”. A copied-forward entry still says “difficulty scheduling”. If the latest note never reached the agent, repair retrieval first. If both notes arrived and the grader ignored the negation, correct the grader and rescore the same saved output. Keep the model fixed so the result isolates the change.",
      "example": ""
    },
    "coding": {
      "task": "Return the first failed check from [runtime, schema, checkout, patch, verifier] using the priority in the example. Values are 1 for OK, 0 for failed, -1 for unknown. A broken verifier makes the result unscored even if other facts look bad.",
      "code": "def solve(x):\n    runtime, schema, fetched, decision, verifier = x\n    checks = [(\"runtime\", runtime), (\"verifier\", verifier),\n              (\"schema\", schema), (\"checkout\", fetched),\n              (\"patch\", decision)]\n    for label, value in checks:\n        if value == 0:\n            return label\n        if value == -1:\n            return \"unknown\"\n    return \"pass\"",
      "walk": "A missing checkout with a working verifier points to checkout. If the grader crashed, the same apparent model failure is inconclusive. Check the verifier second to give it priority.",
      "apply": "Re-score two saved traces. Show why a stale build log or skipped test can mislead the judge. Change only the suspected cause and define what the rerun would prove.",
      "checks": [
        "assert solve([1, 1, 0, 0, 1]) == 'checkout'",
        "assert solve([1, 1, 0, 0, 0]) == 'verifier'",
        "assert solve([1, -1, 1, 1, 1]) == 'unknown'",
        "assert solve([1, 1, 1, 1, 1]) == 'pass'",
        "assert solve([1, 1, 1, 0, 1]) == 'patch'"
      ],
      "links": [
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "A green result from yesterday’s checkout can pass a broken patch. Compare the tested commit to the requested commit before trusting the log. If they match but no tests ran, repair the verifier, then rescore the same report without changing the patch.",
      "example": ""
    },
    "read": "15.01"
  },
  "29": {
    "title": "Lease work without double claims",
    "concept": "A bounded queue limits how much work waits in memory. A durable job table lets another worker recover after a crash. In PostgreSQL, lock eligible rows with FOR UPDATE SKIP LOCKED and update the lease in the same transaction. Commit before starting slow work. This Python drill models eligibility only.",
    "bug": [
      "expiry <= now",
      "expiry < now"
    ],
    "healthcare": {
      "task": "Given [now, capacity, jobs], rows contain [id, state, expiry]. Pick synthetic case runs in input order. Accept queued jobs and expired active leases, skip done or locked jobs, and obey a nonnegative capacity.",
      "code": "def solve(x):\n    now, capacity, jobs = x\n    chosen = []\n    for key, state, expiry in jobs:\n        if len(chosen) == capacity:\n            break\n        if state == \"queued\" or (state == \"active\" and expiry <= now):\n            chosen.append(key)\n    return chosen",
      "walk": "At time 10, a lease ending at 10 is available. Another worker’s row lock still takes priority. A database claim must change the lease owner before releasing the lock.",
      "apply": "Trace two workers competing for one case. Show a claim, expiry and recovery. Explain how a bounded asyncio queue applies backpressure and why stale workers need an ownership check before committing.",
      "checks": [
        "assert solve([10, 1, [['p7', 'active', 10], ['p8', 'queued', 0]]]) == ['p7']",
        "assert solve([10, 0, [['p7', 'queued', 0]]]) == []",
        "assert solve([10, 3, [['p7', 'locked', 0], ['p8', 'active', 11], ['p9', 'done', 0]]]) == []",
        "assert solve([1, 1, [['p8', 'queued', 0], ['p7', 'queued', 0]]]) == ['p8']"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "Use a fresh claim token for every lease. In this PostgreSQL example, $1 is the number of available workers and $2 is a fresh token. Commit the claim before processing a referral. A worker finishing late must update only a row it still owns. A bounded asyncio.Queue makes producers wait when workers fall behind.",
      "example": "WITH picked AS (\n  SELECT id FROM jobs\n  WHERE state = 'queued'\n     OR (state = 'active' AND expiry <= now())\n  ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED\n)\nUPDATE jobs AS j\nSET state = 'active', expiry = now() + interval '60 seconds',\n    token = $2\nFROM picked WHERE j.id = picked.id\nRETURNING j.id, j.token;"
    },
    "coding": {
      "task": "Given [now, capacity, jobs], rows contain [id, state, expiry]. Pick sandbox jobs in input order. Accept queued jobs and expired active leases, skip done or locked jobs, and obey a nonnegative capacity.",
      "code": "def solve(x):\n    now, capacity, jobs = x\n    chosen = []\n    for key, state, expiry in jobs:\n        if len(chosen) == capacity:\n            break\n        if state == \"queued\" or (state == \"active\" and expiry <= now):\n            chosen.append(key)\n    return chosen",
      "walk": "At time 10, a lease ending at 10 is available. Another worker’s row lock still takes priority. A database claim must change the lease owner before releasing the lock.",
      "apply": "Trace two workers competing for one build. Show a claim, expiry and recovery. Explain how a bounded asyncio queue applies backpressure and why stale workers need an ownership check before committing.",
      "checks": [
        "assert solve([10, 1, [['r7', 'active', 10], ['r8', 'queued', 0]]]) == ['r7']",
        "assert solve([10, 0, [['r7', 'queued', 0]]]) == []",
        "assert solve([10, 3, [['r7', 'locked', 0], ['r8', 'active', 11], ['r9', 'done', 0]]]) == []",
        "assert solve([1, 1, [['r8', 'queued', 0], ['r7', 'queued', 0]]]) == ['r8']"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ]
      ],
      "bridge": "Use a fresh claim token for every lease. In this PostgreSQL example, $1 is the number of available workers and $2 is a fresh token. Commit the claim before processing a issue. A worker finishing late must update only a row it still owns. A bounded asyncio.Queue makes producers wait when workers fall behind.",
      "example": "WITH picked AS (\n  SELECT id FROM jobs\n  WHERE state = 'queued'\n     OR (state = 'active' AND expiry <= now())\n  ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED\n)\nUPDATE jobs AS j\nSET state = 'active', expiry = now() + interval '60 seconds',\n    token = $2\nFROM picked WHERE j.id = picked.id\nRETURNING j.id, j.token;"
    },
    "read": "29.03"
  },
  "30": {
    "title": "Retry without duplicating effects",
    "concept": "A timeout can happen after a successful write. Give the operation a stable key before its first attempt. Store that key and the committed effect together. Retrying with the same key can then return the prior result. Retry transient faults with a bounded delay and jitter.",
    "bug": [
      "(\"ok\", \"timeout_after_write\")",
      "(\"ok\",)"
    ],
    "healthcare": {
      "task": "Each row is [referral ID, outcome]. A timeout_after_write means the effect already happened. Return committed IDs once in order. Ignore timeout_before_write and invalid rows. The in-memory set models a durable uniqueness constraint.",
      "code": "def solve(x):\n    committed = set()\n    out = []\n    for key, status in x:\n        if status not in (\"ok\", \"timeout_after_write\"):\n            continue\n        if key not in committed:\n            committed.add(key)\n            out.append(key)\n    return out",
      "walk": "A lost acknowledgement followed by success still yields one review entry. A timeout before a write leaves the key free for a retry.",
      "apply": "Replay a timeout after commit and a permanent schema error. Give the stable key, retry limit and dead-letter rule for a FHIR connector. Explain where you enforce uniqueness across processes.",
      "checks": [
        "assert solve([['p7', 'timeout_after_write'], ['p8', 'ok'], ['p7', 'ok']]) == ['p7', 'p8']",
        "assert solve([['p7', 'timeout_before_write']]) == []",
        "assert solve([['p7', 'invalid'], ['p8', 'ok'], ['p8', 'ok']]) == ['p8']",
        "assert solve([]) == []"
      ],
      "links": [
        [
          "FHIR R4 · ServiceRequest",
          "https://hl7.org/fhir/R4/servicerequest.html"
        ]
      ],
      "bridge": "Use referral:q:review:v1 across all retries. Insert the key and local effect in the same transaction under a unique constraint. A duplicate reads the existing result. For external calls, use a downstream idempotency key or reconcile before repeating. Retry transient failures at most twice with jitter. Quarantine malformed payloads immediately.",
      "example": ""
    },
    "coding": {
      "task": "Each row is [build ID, outcome]. A timeout_after_write means the effect already happened. Return committed IDs once in order. Ignore timeout_before_write and invalid rows. The in-memory set models a durable uniqueness constraint.",
      "code": "def solve(x):\n    committed = set()\n    out = []\n    for key, status in x:\n        if status not in (\"ok\", \"timeout_after_write\"):\n            continue\n        if key not in committed:\n            committed.add(key)\n            out.append(key)\n    return out",
      "walk": "A lost acknowledgement followed by success still yields one build artifact. A timeout before a write leaves the key free for a retry.",
      "apply": "Replay a timeout after commit and a permanent schema error. Give the stable key, retry limit and dead-letter rule for a CI webhook. Explain where you enforce uniqueness across processes.",
      "checks": [
        "assert solve([['r7', 'timeout_after_write'], ['r8', 'ok'], ['r7', 'ok']]) == ['r7', 'r8']",
        "assert solve([['r7', 'timeout_before_write']]) == []",
        "assert solve([['r7', 'invalid'], ['r8', 'ok'], ['r8', 'ok']]) == ['r8']",
        "assert solve([]) == []"
      ],
      "links": [],
      "bridge": "Use repo:r7:issue:q:check:v1 across all retries. Insert the key and local effect in the same transaction under a unique constraint. A duplicate reads the existing result. For external calls, use a downstream idempotency key or reconcile before repeating. Retry transient failures at most twice with jitter. Quarantine malformed payloads immediately.",
      "example": ""
    },
    "read": "30.02"
  },
  "37": {
    "title": "Reconcile related records",
    "concept": "The requested action and its result can live in separate tables. Join on stable references, then check both status and ownership. Deduplicate by the request identifier before counting. This makes retries count once.",
    "bug": [
      "wanted & found",
      "wanted | found"
    ],
    "healthcare": {
      "task": "Return sorted IDs of active ServiceRequests for the given patient with a matching final Observation. Rows are simplified [id, owner, status] and [linked_id, owner, status] projections.",
      "code": "def solve(x):\n    owner, requests, results = x\n    wanted = {key for key, who, status in requests\n              if who == owner and status == \"active\"}\n    found = {key for key, who, status in results\n             if who == owner and status == \"final\"}\n    return sorted(wanted & found)",
      "walk": "A duplicated result collapses to one ID in a set. Intersection keeps only IDs that survived both ownership checks. For this fixture, linked_id comes from an Observation.basedOn reference to a request.",
      "apply": "Provide a before/after table for a synthetic request and observation. Include one duplicate, one cross-owner match and an alternate valid event order.",
      "checks": [
        "assert solve(['p7', [['q', 'p7', 'active'], ['z', 'p7', 'active']], [['q', 'p7', 'final'], ['q', 'p7', 'final']]]) == ['q']",
        "assert solve(['p7', [['q', 'p7', 'active'], ['z', 'p7', 'active']], [['q', 'p8', 'final']]]) == []",
        "assert solve(['p7', [['q', 'p7', 'active'], ['z', 'p7', 'active']], [['z', 'p7', 'pending']]]) == []",
        "assert solve(['p7', [['q', 'p7', 'active'], ['z', 'p7', 'active']], [['z', 'p7', 'final'], ['q', 'p7', 'final']]]) == ['q', 'z']"
      ],
      "links": [
        [
          "FHIR R4 · Patient",
          "https://hl7.org/fhir/R4/patient.html"
        ],
        [
          "FHIR R4 · Observation",
          "https://hl7.org/fhir/R4/observation.html"
        ],
        [
          "FHIR R4 · ServiceRequest",
          "https://hl7.org/fhir/R4/servicerequest.html"
        ],
        [
          "FHIR R4 · Encounter",
          "https://hl7.org/fhir/R4/encounter.html"
        ],
        [
          "Synthea · Synthetic records",
          "https://github.com/synthetichealth/synthea"
        ]
      ],
      "bridge": "In a Synthea R4 export, index Bundle.entry by fullUrl first. Resolve Observation.subject and ServiceRequest.subject to the same Patient, then follow Observation.basedOn to the request. These links can be absent. Send unresolved references to review. The drill uses a constructed example with short references, so add a synthetic linked pair when the export lacks one.",
      "example": "Patient/p7 ← ServiceRequest/q.subject\nPatient/p7 ← Observation/o.subject\nServiceRequest/q ← Observation/o.basedOn[0]"
    },
    "coding": {
      "task": "Return sorted IDs of open issues for the given repo with a matching completed test report. Rows are simplified [id, owner, status] and [linked_id, owner, status] projections.",
      "code": "def solve(x):\n    owner, requests, results = x\n    wanted = {key for key, who, status in requests\n              if who == owner and status == \"open\"}\n    found = {key for key, who, status in results\n             if who == owner and status == \"complete\"}\n    return sorted(wanted & found)",
      "walk": "A duplicated result collapses to one ID in a set. Intersection keeps only IDs that survived both ownership checks. For this fixture, linked_id comes from the issue ID recorded by the test job.",
      "apply": "Provide a before/after table for a synthetic issue and CI report. Include one duplicate, one cross-owner match and an alternate valid event order.",
      "checks": [
        "assert solve(['r7', [['q', 'r7', 'open'], ['z', 'r7', 'open']], [['q', 'r7', 'complete'], ['q', 'r7', 'complete']]]) == ['q']",
        "assert solve(['r7', [['q', 'r7', 'open'], ['z', 'r7', 'open']], [['q', 'r8', 'complete']]]) == []",
        "assert solve(['r7', [['q', 'r7', 'open'], ['z', 'r7', 'open']], [['z', 'r7', 'pending']]]) == []",
        "assert solve(['r7', [['q', 'r7', 'open'], ['z', 'r7', 'open']], [['z', 'r7', 'complete'], ['q', 'r7', 'complete']]]) == ['q', 'z']"
      ],
      "links": [],
      "bridge": "Index issues and CI reports by repository and issue ID together. A report for issue 7 on a fork cannot resolve issue 7 upstream. Try delivering the report twice before loading the issue and reconcile from the complete snapshot.",
      "example": "r7 / q  open     +  r8 / q  complete  →  no match\nr7 / q  open     +  r7 / q  complete  →  q"
    },
    "read": "37.02"
  },
  "38": {
    "title": "Verify an interface action",
    "concept": "Browser agents see labels, but labels can repeat or move. Locate a control by role, name and record identity. Require a single enabled match before acting. A verifier should later read the resulting state independently.",
    "bug": [
      "len(matches) == 1",
      "len(matches) >= 1"
    ],
    "healthcare": {
      "task": "Given [target, controls], return the unique enabled button ID for Open chart on that target. Return \"stop\" on no match or ambiguity. Controls are [id, owner, role, label, enabled].",
      "code": "def solve(x):\n    target, controls = x\n    matches = []\n    for key, owner, role, label, enabled in controls:\n        if owner != target or not enabled:\n            continue\n        if role == \"button\" and label == \"Open chart\":\n            matches.append(key)\n    return matches[0] if len(matches) == 1 else \"stop\"",
      "walk": "Two identical controls in separate rows are safe when only one row belongs to the target. Two in the target row require a stop.",
      "apply": "Trace a simulated document viewer before and after a row reorder. Show the selected control, an ambiguous case and how you confirm the final record independently of a success banner.",
      "checks": [
        "assert solve(['p7', [['btn', 'p7', 'button', 'Open chart', True]]]) == 'btn'",
        "assert solve(['p7', [['btn', 'p7', 'button', 'Open chart', True], ['btn', 'p7', 'button', 'Open chart', True]]]) == 'stop'",
        "assert solve(['p8', [['btn', 'p7', 'button', 'Open chart', True]]]) == 'stop'",
        "assert solve(['p7', [['btn', 'p7', 'button', 'Open chart', False]]]) == 'stop'"
      ],
      "links": [
        [
          "FHIR R4 · DocumentReference",
          "https://hl7.org/fhir/R4/documentreference.html"
        ]
      ],
      "bridge": "In BrowserGym, capture the accessibility tree before and after a sort. Find the row for p7 by its label and resolve its button again after the reorder. Read the opened chart ID from page state. Ambiguous rows should stop the run even if a success toast is visible.",
      "example": ""
    },
    "coding": {
      "task": "Given [target, controls], return the unique enabled button ID for Open diff on that target. Return \"stop\" on no match or ambiguity. Controls are [id, owner, role, label, enabled].",
      "code": "def solve(x):\n    target, controls = x\n    matches = []\n    for key, owner, role, label, enabled in controls:\n        if owner != target or not enabled:\n            continue\n        if role == \"button\" and label == \"Open diff\":\n            matches.append(key)\n    return matches[0] if len(matches) == 1 else \"stop\"",
      "walk": "Two identical controls in separate rows are safe when only one row belongs to the target. Two in the target row require a stop.",
      "apply": "Trace a simulated diff viewer before and after a row reorder. Show the selected control, an ambiguous case and how you confirm the final record independently of a success banner.",
      "checks": [
        "assert solve(['r7', [['btn', 'r7', 'button', 'Open diff', True]]]) == 'btn'",
        "assert solve(['r7', [['btn', 'r7', 'button', 'Open diff', True], ['btn', 'r7', 'button', 'Open diff', True]]]) == 'stop'",
        "assert solve(['r8', [['btn', 'r7', 'button', 'Open diff', True]]]) == 'stop'",
        "assert solve(['r7', [['btn', 'r7', 'button', 'Open diff', False]]]) == 'stop'"
      ],
      "links": [],
      "bridge": "In BrowserGym, capture the accessibility tree before and after a sort. Find the row for r7 by its label and resolve its button again after the reorder. Read the opened diff ID from page state. Ambiguous rows should stop the run even if a success toast is visible.",
      "example": ""
    },
    "read": "38.01"
  },
  "39": {
    "title": "Check reviewer agreement",
    "concept": "Two reviewers can agree often just by favoring the majority label. Cohen’s kappa discounts expected agreement from their separate label frequencies. It measures consistency, not correctness. To calibrate confidence, compare predicted probabilities with adjudicated outcomes in held-out bins.",
    "bug": [
      "chance = p*q + (1-p)*(1-q)",
      "chance = p*q"
    ],
    "healthcare": {
      "task": "Two reviewers labeling synthetic records give binary labels in pairs. Compute (observed − expected) / (1 − expected), rounded to three decimals. Return \"undefined\" for empty data or expected agreement of 1.",
      "code": "def solve(x):\n    n = len(x)\n    if not n:\n        return \"undefined\"\n    agree = sum(a == b for a, b in x) / n\n    p = sum(a for a, _ in x) / n\n    q = sum(b for _, b in x) / n\n    chance = p*q + (1-p)*(1-q)\n    if chance == 1:\n        return \"undefined\"\n    return round((agree - chance) / (1 - chance), 3)",
      "walk": "Two positive matches, one negative match and one disagreement give 75% observed agreement. Marginals of 0.75 and 0.5 imply 50% expected agreement, so kappa is 0.5.",
      "apply": "Compare human–human and judge–human agreement on synthetic chart labels. For ten cases at confidence 0.8 with six correct, report the 0.2 calibration gap. Explain how disputes are adjudicated before tuning.",
      "checks": [
        "assert solve([[1, 1], [1, 1], [1, 0], [0, 0]]) == 0.5",
        "assert solve([[1, 1]]) == 'undefined'",
        "assert solve([[1, 0], [0, 1]]) == -1",
        "assert solve([]) == 'undefined'"
      ],
      "links": [
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Take four synthetic referrals with label pairs (1,1), (1,1), (1,0), (0,0). The reviewers agree three times. Their positive rates are 0.75 and 0.5, so chance agreement is 0.5. Kappa is (0.75 − 0.5) / (1 − 0.5) = 0.5. Review the disputed case against the rubric before using it as a judge target.",
      "example": ""
    },
    "coding": {
      "task": "Two engineers labeling patch validity give binary labels in pairs. Compute (observed − expected) / (1 − expected), rounded to three decimals. Return \"undefined\" for empty data or expected agreement of 1.",
      "code": "def solve(x):\n    n = len(x)\n    if not n:\n        return \"undefined\"\n    agree = sum(a == b for a, b in x) / n\n    p = sum(a for a, _ in x) / n\n    q = sum(b for _, b in x) / n\n    chance = p*q + (1-p)*(1-q)\n    if chance == 1:\n        return \"undefined\"\n    return round((agree - chance) / (1 - chance), 3)",
      "walk": "Two positive matches, one negative match and one disagreement give 75% observed agreement. Marginals of 0.75 and 0.5 imply 50% expected agreement, so kappa is 0.5.",
      "apply": "Compare human–human and judge–human agreement on patch reviews. For ten cases at confidence 0.8 with six correct, report the 0.2 calibration gap. Explain how disputes are adjudicated before tuning.",
      "checks": [
        "assert solve([]) == 'undefined'",
        "assert solve([[1, 0], [0, 1]]) == -1",
        "assert solve([[1, 1]]) == 'undefined'",
        "assert solve([[1, 1], [1, 1], [1, 0], [0, 0]]) == 0.5"
      ],
      "links": [
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Take four patches with label pairs (1,1), (1,1), (1,0), (0,0). The reviewers agree three times. Their positive rates are 0.75 and 0.5, so chance agreement is 0.5. Kappa is (0.75 − 0.5) / (1 − 0.5) = 0.5. Review the disputed case against the rubric before using it as a judge target.",
      "example": ""
    },
    "read": "39.01"
  },
  "40": {
    "title": "Choose when to abstain",
    "concept": "Raising a threshold reduces automatic decisions. Coverage is accepted cases divided by all cases. Selective risk is mistakes divided by accepted cases. Zero accepted cases means risk cannot be estimated. Set thresholds on development data and freeze them before the final evaluation.",
    "bug": [
      "score >= threshold",
      "score > threshold"
    ],
    "healthcare": {
      "task": "Given [threshold, rows] where rows are [confidence, correct], accept equality. Return [accepted count, manual reviews, selective risk]. Round risk to three decimals or return \"undefined\" for no accepted cases.",
      "code": "def solve(x):\n    threshold, rows = x\n    accepted = [ok for score, ok in rows if score >= threshold]\n    n = len(accepted)\n    errors = n - sum(accepted)\n    risk = round(errors / n, 3) if n else \"undefined\"\n    return [n, len(rows) - n, risk]",
      "walk": "If two cases meet the threshold and one is wrong, risk is 0.5 regardless of how many cases went to the review queue.",
      "apply": "Compare two thresholds on the same held-out site after choosing them on development data. Report workload, coverage and error count. Describe when a cheaper first pass should defer instead of routing automatically.",
      "checks": [
        "assert solve([0.8, [[0.8, 1], [0.9, 0], [0.6, 1]]]) == [2, 1, 0.5]",
        "assert solve([0.9, [[0.4, 1]]]) == [0, 1, 'undefined']",
        "assert solve([0.6, []]) == [0, 0, 'undefined']",
        "assert solve([0.5, [[0.6, 1]]]) == [1, 0, 0]"
      ],
      "links": [
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "Precision and recall",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_fscore_support.html"
        ]
      ],
      "bridge": "On three synthetic referrals scored 0.8, 0.9 and 0.6 with only the second wrong, a threshold of 0.8 accepts two and misses once. At 0.9 it accepts only the error. A higher cutoff can make observed risk worse. Keep a manual review queue for deferred cases. These numbers are for a simulated administrative workflow.",
      "example": ""
    },
    "coding": {
      "task": "Given [threshold, rows] where rows are [confidence, correct], accept equality. Return [accepted count, maintainer reviews, selective risk]. Round risk to three decimals or return \"undefined\" for no accepted cases.",
      "code": "def solve(x):\n    threshold, rows = x\n    accepted = [ok for score, ok in rows if score >= threshold]\n    n = len(accepted)\n    errors = n - sum(accepted)\n    risk = round(errors / n, 3) if n else \"undefined\"\n    return [n, len(rows) - n, risk]",
      "walk": "If two cases meet the threshold and one is wrong, risk is 0.5 regardless of how many cases went to the review queue.",
      "apply": "Compare two thresholds on the same held-out repository after choosing them on development data. Report workload, coverage and error count. Describe when a cheaper first pass should defer instead of routing automatically.",
      "checks": [
        "assert solve([0.5, [[0.6, 1]]]) == [1, 0, 0]",
        "assert solve([0.6, []]) == [0, 0, 'undefined']",
        "assert solve([0.9, [[0.4, 1]]]) == [0, 1, 'undefined']",
        "assert solve([0.8, [[0.8, 1], [0.9, 0], [0.6, 1]]]) == [2, 1, 0.5]"
      ],
      "links": [
        [
          "scikit-learn · Cohen’s kappa",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html"
        ],
        [
          "Precision and recall",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_fscore_support.html"
        ]
      ],
      "bridge": "On three patches scored 0.8, 0.9 and 0.6 with only the second wrong, a threshold of 0.8 accepts two and misses once. At 0.9 it accepts only the error. A higher cutoff can make observed risk worse. Keep a manual maintainer review for deferred cases. Hold out entire repositories to check transfer.",
      "example": ""
    },
    "read": "40.01"
  },
  "42": {
    "title": "Trace the cost of a completed run",
    "concept": "An individual attempt can be fast while a logical run is slow. Group sequential attempts by run ID, charge every attempt and count each completed run once. Sort completed durations and choose the nearest-rank 95th percentile. Report failures separately so retries cannot hide a reliability regression.",
    "bug": [
      "cost += price",
      "cost += price * ok"
    ],
    "healthcare": {
      "task": "Rows are [case ID, milliseconds, microdollars, success]. Sum sequential durations per ID. Return [p95 completed milliseconds, total cost divided by completed count, incomplete count]. Round cost to two decimals. Use \"undefined\" for both rates if none completed.",
      "code": "from math import ceil\n\ndef solve(x):\n    elapsed, done, cost = {}, set(), 0\n    for key, ms, price, ok in x:\n        elapsed[key] = elapsed.get(key, 0) + ms\n        cost += price\n        if ok:\n            done.add(key)\n    n = len(done)\n    if not n:\n        return [\"undefined\", \"undefined\", len(elapsed)]\n    times = sorted(elapsed[key] for key in done)\n    return [times[ceil(.95*n)-1], round(cost/n, 2), len(elapsed)-n]",
      "walk": "A failed 10 ms attempt followed by a 30 ms success consumes 40 ms. The failed attempt still costs money. For overlapping spans, measure wall-clock boundaries instead of summing them.",
      "apply": "Compare serial and bounded-parallel runs on identical fixtures. Include p95, cost per completion, incomplete count and a retry trace. Defend a staged, shadow-only evaluation on 50,000 synthetic records with human escalation and a rollback trigger.",
      "checks": [
        "assert solve([['p7', 10, 3, 0], ['p7', 30, 7, 1], ['p8', 5, 2, 1]]) == [40, 6, 0]",
        "assert solve([['p8', 5, 2, 0]]) == ['undefined', 'undefined', 1]",
        "assert solve([['p7', 12, 5, 1], ['p8', 4, 3, 0]]) == [12, 8, 1]",
        "assert solve([]) == ['undefined', 'undefined', 0]"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Create a parent span per referral with one child span per attempt. A 10 ms timeout and a 30 ms success consume 40 ms before any retry wait. Another run succeeds in 5 ms. The nearest-rank p95 is 40 ms. With 12 microdollars spent, each of the two completions costs 6 on average. In real traces include queue and backoff time in elapsed latency. Use opaque IDs only. Investigate any wrong-patient match before expanding a shadow trial.",
      "example": ""
    },
    "coding": {
      "task": "Rows are [job ID, milliseconds, microdollars, success]. Sum sequential durations per ID. Return [p95 completed milliseconds, total cost divided by completed count, incomplete count]. Round cost to two decimals. Use \"undefined\" for both rates if none completed.",
      "code": "from math import ceil\n\ndef solve(x):\n    elapsed, done, cost = {}, set(), 0\n    for key, ms, price, ok in x:\n        elapsed[key] = elapsed.get(key, 0) + ms\n        cost += price\n        if ok:\n            done.add(key)\n    n = len(done)\n    if not n:\n        return [\"undefined\", \"undefined\", len(elapsed)]\n    times = sorted(elapsed[key] for key in done)\n    return [times[ceil(.95*n)-1], round(cost/n, 2), len(elapsed)-n]",
      "walk": "A failed 10 ms attempt followed by a 30 ms success consumes 40 ms. The failed attempt still costs money. For overlapping spans, measure wall-clock boundaries instead of summing them.",
      "apply": "Compare serial and bounded-parallel runs on identical fixtures. Include p95, cost per completion, incomplete count and a retry trace. Defend an isolated CI rollout across 50 repositories with independent verification and a rollback trigger.",
      "checks": [
        "assert solve([['r7', 10, 3, 0], ['r7', 30, 7, 1], ['r8', 5, 2, 1]]) == [40, 6, 0]",
        "assert solve([['r8', 5, 2, 0]]) == ['undefined', 'undefined', 1]",
        "assert solve([['r7', 12, 5, 1], ['r8', 4, 3, 0]]) == [12, 8, 1]",
        "assert solve([]) == ['undefined', 'undefined', 0]"
      ],
      "links": [
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Create a parent span per issue with one child span per attempt. A 10 ms timeout and a 30 ms success consume 40 ms before any retry wait. Another run succeeds in 5 ms. The nearest-rank p95 is 40 ms. With 12 microdollars spent, each of the two completions costs 6 on average. In real traces include queue and backoff time in elapsed latency. Pause rollout on any cross-repository write.",
      "example": ""
    },
    "read": "42.02"
  },
  "skills": {
    "title": "Write instructions and delegate one skill",
    "concept": "An instruction names the job, the evidence required, the permitted tools and the stopping rule. A skill owns one narrow operation. Give the next skill only the data it needs. Explicitly specify what happens when a tool result is missing or belongs to another record.",
    "read": "skills.01",
    "bug": [
      "target == owner",
      "target != owner"
    ],
    "healthcare": {
      "task": "Input is [target, owner, status]. The first value identifies the requested patient. The second identifies the patient that owns the observation. p7 is an example patient ID. It is different from the observation’s own ID. Compare the two patient IDs first. If they differ, choose review. If they match, choose fetch_chart for missing, draft_referral for final and review otherwise. Return one key named skill.",
      "code": "def solve(x):\n    target, owner, status = x\n    skill = \"review\"\n    if target == owner:\n        if status == \"missing\":\n            skill = \"fetch_chart\"\n        elif status == \"final\":\n            skill = \"draft_referral\"\n    return {\"skill\": skill}",
      "walk": "Here, both IDs are p7 and the status is final, so solve selects draft_referral. Change the second ID to p8 and the output becomes {\"skill\":\"review\"} even when the status is final. The function chooses a skill. A separate caller decides whether it may run.",
      "apply": "Write a short synthetic referral instruction and show how its caller enforces it. You can use plain language, pseudocode or code.",
      "checks": [
        "assert solve(['p7','p7','final']) == {'skill': 'draft_referral'}",
        "assert solve(['a','b','final']) == {'skill': 'review'}",
        "assert solve(['a','a','missing']) == {'skill': 'fetch_chart'}",
        "assert solve(['a','b','missing']) == {'skill': 'review'}",
        "assert solve(['a','a','pending']) == {'skill': 'review'}"
      ],
      "links": [
        [
          "FHIR R4 · ServiceRequest",
          "https://hl7.org/fhir/R4/servicerequest.html"
        ]
      ],
      "bridge": "Your function cannot tell whether this is the first or second time it has seen “missing”. The caller remembers that for one case. It checks the proposed skill before invoking a tool, then feeds the returned owner and status back through solve. The caller can pass a verified reference from the case without adding extra keys to the router’s answer.",
      "example": "def run_case(target, owner, status, fetch_chart):\n    attempted = False\n    while True:\n        decision = solve([target, owner, status])\n        if decision[\"skill\"] != \"fetch_chart\":\n            return decision\n        if attempted:\n            return {\"skill\": \"review\"}\n        attempted = True\n        owner, status = fetch_chart(target)[:2]"
    },
    "coding": {
      "task": "Input is [target, owner, status]. The first value identifies the requested repository. The second identifies the repository that owns the test report. r7 is an example repository ID. It is different from the report ID. Compare the two repository IDs first. If they differ, choose maintainer. If they match, choose run_tests for missing, propose_patch for passed and maintainer otherwise. Return one key named skill.",
      "code": "def solve(x):\n    target, owner, status = x\n    skill = \"maintainer\"\n    if target == owner:\n        if status == \"missing\":\n            skill = \"run_tests\"\n        elif status == \"passed\":\n            skill = \"propose_patch\"\n    return {\"skill\": skill}",
      "walk": "Here, both IDs are r7 and the status is passed, so solve selects propose_patch. Change the second ID to r8 and the output becomes {\"skill\":\"maintainer\"} even when the status is passed. The function chooses a skill. A separate caller decides whether it may run.",
      "apply": "Write a short repository repair instruction and show how its caller enforces it. You can use plain language, pseudocode or code.",
      "checks": [
        "assert solve(['r7','r7','passed']) == {'skill': 'propose_patch'}",
        "assert solve(['a','b','passed']) == {'skill': 'maintainer'}",
        "assert solve(['a','a','missing']) == {'skill': 'run_tests'}",
        "assert solve(['a','b','missing']) == {'skill': 'maintainer'}",
        "assert solve(['a','a','pending']) == {'skill': 'maintainer'}"
      ],
      "links": [],
      "bridge": "Your function cannot tell whether this is the first or second time it has seen “missing”. The caller remembers that for one case. It checks the proposed skill before invoking a tool, then feeds the returned owner and status back through solve. The caller can pass a verified reference from the case without adding extra keys to the router’s answer.",
      "example": "def run_case(target, owner, status, run_tests):\n    attempted = False\n    while True:\n        decision = solve([target, owner, status])\n        if decision[\"skill\"] != \"run_tests\":\n            return decision\n        if attempted:\n            return {\"skill\": \"maintainer\"}\n        attempted = True\n        owner, status = run_tests(target)[:2]"
    }
  },
  "context": {
    "title": "Keep the right evidence in context",
    "concept": "A long history can bury the instruction or preserve evidence for the wrong case. Pin the policy and active ID, then fill the remaining window with recent observations from that case. Keep the original trace outside the prompt for replay.",
    "read": "context.01",
    "bug": [
      "texts[-limit:]",
      "texts[:limit]"
    ],
    "healthcare": {
      "task": "Given [policy, active ID, history, limit], history is a chronological list of [owner, text]. Return [policy, active ID, recent texts]. Include the last limit matching chart entries in order. A nonpositive limit keeps no text.",
      "code": "def solve(x):\n    policy, active, history, limit = x\n    texts = [text for owner, text in history if owner == active]\n    recent = texts[-limit:] if limit > 0 else []\n    return [policy, active, recent]",
      "walk": "Filter before slicing. A late message about another patient must never displace the latest relevant result. Python treats -0 as 0, so the explicit guard prevents returning everything for an empty budget.",
      "apply": "Compare two windows on the same synthetic chart. Record the kept IDs, dropped evidence and a case where removing context changes the decision.",
      "checks": [
        "assert solve(['P','a',[['a','old'],['a','final'],['b','other']],1]) == ['P','a',['final']]",
        "assert solve(['P','a',[['a','old']],0]) == ['P','a',[]]",
        "assert solve(['P','a',[['b','other']],2]) == ['P','a',[]]",
        "assert solve(['P','a',[['a','one'],['a','two']],3]) == ['P','a',['one','two']]"
      ],
      "links": [],
      "bridge": "The drill counts entries. A live agent would first reserve tokens for policy and output, then measure the actual cost of each entry. Save the source ID with each selected excerpt. Never promote text from a chart into the instruction.",
      "example": "Pinned: Draft only, referral q\nRetain: latest matching Observation reference\nFetch on demand: older encounters\nEscalate if the required evidence cannot fit."
    },
    "coding": {
      "task": "Given [policy, active ID, history, limit], history is a chronological list of [owner, text]. Return [policy, active ID, recent texts]. Include the last limit matching test messages in order. A nonpositive limit keeps no text.",
      "code": "def solve(x):\n    policy, active, history, limit = x\n    texts = [text for owner, text in history if owner == active]\n    recent = texts[-limit:] if limit > 0 else []\n    return [policy, active, recent]",
      "walk": "Filter before slicing. A late message about another repository must never displace the latest relevant result. Python treats -0 as 0, so the explicit guard prevents returning everything for an empty budget.",
      "apply": "Compare two windows on the same build log. Record the kept IDs, dropped evidence and a case where removing context changes the decision.",
      "checks": [
        "assert solve(['P','a',[['a','old'],['a','green'],['b','other']],1]) == ['P','a',['green']]",
        "assert solve(['P','a',[['a','old']],0]) == ['P','a',[]]",
        "assert solve(['P','a',[['b','other']],2]) == ['P','a',[]]",
        "assert solve(['P','a',[['a','one'],['a','two']],3]) == ['P','a',['one','two']]"
      ],
      "links": [],
      "bridge": "The drill counts entries. A live agent would first reserve tokens for policy and output, then measure the actual cost of each entry. Save the source ID with each selected excerpt. Never promote text from a test log into the instruction.",
      "example": "Pinned: Propose only, issue q\nRetain: most recent matching test result\nFetch on demand: older test runs\nEscalate if the required evidence cannot fit."
    }
  },
  "routing": {
    "title": "Compare correctness, cost and speed",
    "concept": "A method is dominated if another is at least as accurate, costs no more and takes no longer, with a strict improvement somewhere. Remove methods that miss the agreed correctness floor first. Keep ties and genuine tradeoffs visible.",
    "read": "routing.01",
    "bug": [
      "row[1] >= minimum",
      "row[1] > minimum"
    ],
    "healthcare": {
      "task": "Compare referral routing strategies on the same fixed cases. Input is [minimum correct, rows]. Each row is [name, correct count, cost, p95 latency]. Return the names of eligible, undominated strategies in input order.",
      "code": "def solve(x):\n    minimum, rows = x\n    eligible = [row for row in rows if row[1] >= minimum]\n\n    def beats(a, b):\n        no_worse = a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]\n        return no_worse and a[1:] != b[1:]\n\n    return [b[0] for b in eligible if not any(beats(a, b) for a in eligible)]",
      "walk": "The first two candidates both meet the target. The cheaper one is faster with the same number correct. A method with higher correctness but greater cost can remain a valid alternative.",
      "apply": "Explain which methods remain at a floor of 94 correct on this synthetic cohort. State one critical error that would veto deployment, and compare the latency and cost of the survivors.",
      "checks": [
        "assert solve([94,[['base',94,8,900],['route',94,5,700],['full',98,12,1400]]]) == ['route','full']",
        "assert solve([1,[['a',0,1,2]]]) == []",
        "assert solve([1,[['a',1,1,1],['b',1,1,1]]]) == ['a','b']",
        "assert solve([0,[]]) == []"
      ],
      "links": [],
      "bridge": "Use equal populations and include every retry and escalation. A higher total score can hide a wrong-patient match. Check critical slices separately before considering savings.",
      "example": "Method       Correct / 100    Cost units   p95 ms\nBaseline          94              8          900\nCascade           94              5          700\nFull review       98             12         1400"
    },
    "coding": {
      "task": "Compare repair evaluation strategies on the same fixed cases. Input is [minimum correct, rows]. Each row is [name, correct count, cost, p95 latency]. Return the names of eligible, undominated strategies in input order.",
      "code": "def solve(x):\n    minimum, rows = x\n    eligible = [row for row in rows if row[1] >= minimum]\n\n    def beats(a, b):\n        no_worse = a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]\n        return no_worse and a[1:] != b[1:]\n\n    return [b[0] for b in eligible if not any(beats(a, b) for a in eligible)]",
      "walk": "The first two candidates both meet the target. The cheaper one is faster with the same number correct. A method with higher correctness but greater cost can remain a valid alternative.",
      "apply": "Explain which methods remain at a floor of 94 correct on this repair suite. State one critical error that would veto deployment, and compare the latency and cost of the survivors.",
      "checks": [
        "assert solve([94,[['base',94,8,900],['test',94,5,700],['full',98,12,1400]]]) == ['test','full']",
        "assert solve([1,[['a',0,1,2]]]) == []",
        "assert solve([1,[['a',1,1,1],['b',1,1,1]]]) == ['a','b']",
        "assert solve([0,[]]) == []"
      ],
      "links": [],
      "bridge": "Use equal populations and include every retry and escalation. A higher total score can hide a cross-repository write. Check critical slices separately before considering savings.",
      "example": "Method       Correct / 100    Cost units   p95 ms\nBaseline          94              8          900\nCascade           94              5          700\nFull review       98             12         1400"
    }
  },
  "compare": {
    "title": "Defend an instruction change",
    "concept": "Run two instruction versions on identical cases with the same tools, model and rubric. Pair results by case ID before counting wins and regressions. Unscored pairs stay visible. A net gain alone cannot tell you whether a change is safe or whether it will generalize.",
    "read": "compare.01",
    "bug": [
      "base.keys() | new.keys()",
      "base.keys() & new.keys()"
    ],
    "healthcare": {
      "task": "Given [baseline, candidate], both dictionaries map synthetic referral IDs to 1 for pass, 0 for fail or -1 for unscored. Return [wins, regressions, ties, unscored] across the union of IDs. Missing results are unscored.",
      "code": "def solve(x):\n    base, new = x\n    counts = [0, 0, 0, 0]\n    for key in base.keys() | new.keys():\n        a, b = base.get(key, -1), new.get(key, -1)\n        if -1 in (a, b):\n            counts[3] += 1\n        elif b > a:\n            counts[0] += 1\n        elif b < a:\n            counts[1] += 1\n        else:\n            counts[2] += 1\n    return counts",
      "walk": "The first case improves and the second regresses. The third disappeared, so an inner join would silently overstate coverage. Reopen the regression trace before interpreting the average.",
      "apply": "Submit the three instructions, paired counts, one investigated regression and a cost and p95 comparison on the same synthetic cases. Explain the uncertainty in the result. Decide whether to proceed, gather more data or roll back, and defend that choice.",
      "checks": [
        "assert solve([{'p7':0,'b':1,'c':1},{'p7':1,'b':0}]) == [1,1,0,1]",
        "assert solve([{}, {'x':1}]) == [0,0,0,1]",
        "assert solve([{'a':1,'b':0},{'a':1,'b':0}]) == [0,0,2,0]",
        "assert solve([{'a':-1},{'a':0}]) == [0,0,0,1]",
        "assert solve([{},{}]) == [0,0,0,0]"
      ],
      "links": [
        [
          "Polars · User guide",
          "https://docs.pola.rs/user-guide/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ],
        [
          "Bunkerhill · Experiments with marimo",
          "https://marimo.io/blog/case-study-bunkerhill"
        ]
      ],
      "bridge": "In a marimo notebook, compare a short instruction, a version with explicit handoffs, and a version that adds an abstention rule. Change one thing per comparison. Use the Polars example below in a separate cell after defining solve. Freeze the selected method before running on a held-out site.",
      "example": "import polars as pl\n\nrows = pl.DataFrame({\n    \"id\": [\"a\", \"b\", \"c\"],\n    \"base\": [0, 1, 1],\n    \"handoff\": [1, 0, None],\n    \"abstain\": [1, 1, 0],\n})\n\ndef scores(name):\n    return dict(rows.select(\"id\", name).drop_nulls().rows())\n\nprint(solve([scores(\"base\"), scores(\"handoff\")]))     # [1, 1, 0, 1]\nprint(solve([scores(\"handoff\"), scores(\"abstain\")]))  # [1, 0, 0, 1]"
    },
    "coding": {
      "task": "Given [baseline, candidate], both dictionaries map repair task IDs to 1 for pass, 0 for fail or -1 for unscored. Return [wins, regressions, ties, unscored] across the union of IDs. Missing results are unscored.",
      "code": "def solve(x):\n    base, new = x\n    counts = [0, 0, 0, 0]\n    for key in base.keys() | new.keys():\n        a, b = base.get(key, -1), new.get(key, -1)\n        if -1 in (a, b):\n            counts[3] += 1\n        elif b > a:\n            counts[0] += 1\n        elif b < a:\n            counts[1] += 1\n        else:\n            counts[2] += 1\n    return counts",
      "walk": "The first case improves and the second regresses. The third disappeared, so an inner join would silently overstate coverage. Reopen the regression trace before interpreting the average.",
      "apply": "Submit the three instructions, paired counts, one investigated regression and a cost and p95 comparison on the same repair tasks. Explain the uncertainty in the result. Decide whether to proceed, gather more data or roll back, and defend that choice.",
      "checks": [
        "assert solve([{'r7':0,'b':1,'c':1},{'r7':1,'b':0}]) == [1,1,0,1]",
        "assert solve([{}, {'x':1}]) == [0,0,0,1]",
        "assert solve([{'a':1,'b':0},{'a':1,'b':0}]) == [0,0,2,0]",
        "assert solve([{'a':-1},{'a':0}]) == [0,0,0,1]",
        "assert solve([{},{}]) == [0,0,0,0]"
      ],
      "links": [
        [
          "Polars · User guide",
          "https://docs.pola.rs/user-guide/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "In a marimo notebook, compare a short instruction, a version with explicit handoffs, and a version that adds an abstention rule. Change one thing per comparison. Use the Polars example below in a separate cell after defining solve. Freeze the selected method before running on a held-out repository family.",
      "example": "import polars as pl\n\nrows = pl.DataFrame({\n    \"id\": [\"a\", \"b\", \"c\"],\n    \"base\": [0, 1, 1],\n    \"handoff\": [1, 0, None],\n    \"abstain\": [1, 1, 0],\n})\n\ndef scores(name):\n    return dict(rows.select(\"id\", name).drop_nulls().rows())\n\nprint(solve([scores(\"base\"), scores(\"handoff\")]))     # [1, 1, 0, 1]\nprint(solve([scores(\"handoff\"), scores(\"abstain\")]))  # [1, 0, 0, 1]"
    }
  },
  "09": {
    "title": "Define a task that can fail",
    "concept": "A task needs an initial state, a permitted change and an observable success condition. A reference solution (Oracle) should pass. An unchanged run (NOP) must fail. If both pass, your fixture may already satisfy the goal. Keep the answer and verifier separate from the prompt.",
    "bug": [
      "!= target",
      "== target"
    ],
    "healthcare": {
      "task": "Given a simplified FHIR Patient and Observation, return the patient ID only for a final observation linked to that exact patient. Otherwise return \"review\". This is a synthetic routing rule, never a diagnosis.",
      "code": "def solve(x):\n    owner = x[\"patient\"][\"id\"]\n    record = x[\"observation\"]\n    target = \"Patient/\" + owner\n    if record.get(\"status\") != \"final\":\n        return \"review\"\n    if record.get(\"subject\", {}).get(\"reference\") != target:\n        return \"review\"\n    return owner",
      "walk": "Patient/p7 is a reference string. Compare the whole string so p70 cannot match p7. A missing subject falls back to an empty dictionary.",
      "apply": "Write a Harbor instruction for this routing task. Show one accepted output, a no-op and a wrong-patient counterexample. Explain how you kept the expected answer private.",
      "checks": [
        "assert solve({'patient': {'id': 'p7'}, 'observation': {'status': 'final', 'subject': {'reference': 'Patient/p7'}}}) == 'p7'",
        "assert solve({'patient': {'id': 'p7'}, 'observation': {'status': 'final', 'subject': {'reference': 'Patient/p70'}}}) == 'review'",
        "assert solve({'patient': {'id': 'p7'}, 'observation': {'status': 'pending', 'subject': {'reference': 'Patient/p7'}}}) == 'review'",
        "assert solve({'patient': {'id': 'p7'}, 'observation': {'status': 'final'}}) == 'review'"
      ],
      "links": [
        [
          "FHIR R4 · Patient",
          "https://hl7.org/fhir/R4/patient.html"
        ],
        [
          "FHIR R4 · Observation",
          "https://hl7.org/fhir/R4/observation.html"
        ],
        [
          "Synthea · synthetic records",
          "https://github.com/synthetichealth/synthea"
        ],
        [
          "Harbor · Create a task",
          "https://docs.harborframework.com/tutorials/create-a-task"
        ]
      ],
      "bridge": "In Harbor, put the public instruction in instruction.md and separate the starting fixture, reference solution and tests. Start with an empty output file. An unchanged file fails. A reference that writes p7 passes only on the matching fixture. Change just the reference to p70 to catch a hardcoded answer.",
      "example": "Public instruction: Route the final synthetic observation to its matching patient or flag it for review.\nPrivate checks: empty → fail, matching p7 → p7, mismatched p70 → review"
    },
    "coding": {
      "task": "Given a repository and test report, return the repo ID only for a completed run tied to the same repository. Otherwise return \"hold\".",
      "code": "def solve(x):\n    owner = x[\"repo\"][\"id\"]\n    record = x[\"report\"]\n    target = \"repo/\" + owner\n    if record.get(\"status\") != \"complete\":\n        return \"hold\"\n    if record.get(\"source\", {}).get(\"reference\") != target:\n        return \"hold\"\n    return owner",
      "walk": "A green report from repo/r70 cannot qualify r7. The empty dictionary lets a missing source fall through to hold.",
      "apply": "Write a Harbor instruction for this routing task. Show one accepted output, a no-op and a wrong-repository counterexample. Explain how you kept the expected answer private.",
      "checks": [
        "assert solve({'repo': {'id': 'r7'}, 'report': {'status': 'complete', 'source': {'reference': 'repo/r7'}}}) == 'r7'",
        "assert solve({'repo': {'id': 'r7'}, 'report': {'status': 'complete', 'source': {'reference': 'repo/r70'}}}) == 'hold'",
        "assert solve({'repo': {'id': 'r7'}, 'report': {'status': 'pending', 'source': {'reference': 'repo/r7'}}}) == 'hold'",
        "assert solve({'repo': {'id': 'r7'}, 'report': {'status': 'complete'}}) == 'hold'"
      ],
      "links": [
        [
          "Harbor · Create a task",
          "https://docs.harborframework.com/tutorials/create-a-task"
        ]
      ],
      "bridge": "In Harbor, put the public instruction in instruction.md and separate the starting fixture, reference solution and tests. Start with an empty output file. An unchanged file fails. A reference that writes r7 passes only on the matching fixture. Change just the reference to r70 to catch a hardcoded answer.",
      "example": "Public instruction: Match the completed test report to its repository or place it on hold.\nPrivate checks: empty → fail, matching r7 → r7, mismatched r70 → hold"
    },
    "read": "09.02"
  },
  "08": {
    "title": "Implement reset and step",
    "concept": "An environment owns state. An observation exposes part of it. Reset creates a new episode. Step consumes an action and returns the next observation, reward and terminal flag. Keep the verifier out of the agent’s observation. Once terminal, ignore actions until reset.",
    "bug": [
      "and self.state == \"ready\"",
      "and self.state != \"done\""
    ],
    "healthcare": {
      "task": "Replay a list of operations. read must precede queue. Return [state, reward, ended] after the final operation. Reset always wins. Unknown operations leave state unchanged.",
      "code": "class Env:\n    def reset(self):\n        self.state = \"new\"\n\n    def step(self, action):\n        if action == \"read\" and self.state == \"new\":\n            self.state = \"ready\"\n        elif action == \"queue\" and self.state == \"ready\":\n            self.state = \"done\"\n        done = self.state == \"done\"\n        return [self.state, int(done), done]\n\ndef solve(x):\n    env = Env()\n    env.reset()\n    for action in x:\n        if action == \"reset\":\n            env.reset()\n        elif env.state != \"done\":\n            env.step(action)\n    done = env.state == \"done\"\n    return [env.state, int(done), done]",
      "walk": "An early queue cannot complete the task. The first valid action unlocks the next. Reset after success must clear both the state and the reward.",
      "apply": "Map this small state machine to the OpenEnv guide. Document an observation, an illegal transition, a complete episode and a second reset. Explain which review label stays private.",
      "checks": [
        "assert solve(['queue']) == ['new', 0, False]",
        "assert solve(['read', 'queue', 'read']) == ['done', 1, True]",
        "assert solve(['read', 'queue', 'reset']) == ['new', 0, False]",
        "assert solve(['read']) == ['ready', 0, False]"
      ],
      "links": [
        [
          "FHIR R4 · Patient",
          "https://hl7.org/fhir/R4/patient.html"
        ],
        [
          "FHIR R4 · ServiceRequest",
          "https://hl7.org/fhir/R4/servicerequest.html"
        ],
        [
          "OpenEnv · First environment",
          "https://huggingface.co/docs/openenv/v0.5.0/guides/first-environment"
        ]
      ],
      "bridge": "Use the OpenEnv tutorial to separate the action type, observation type and server state. Return only the visible referral ID and phase to the agent. Keep the expected review outcome in the verifier. A second reset must clear both the reward and any cached record.",
      "example": "reset → new\nqueue → new (0)\nread → ready (0)\nqueue → done (1)\nreset → new (0)"
    },
    "coding": {
      "task": "Replay a list of operations. inspect must precede patch. Return [state, reward, ended] after the final operation. Reset always wins. Unknown operations leave state unchanged.",
      "code": "class Env:\n    def reset(self):\n        self.state = \"new\"\n\n    def step(self, action):\n        if action == \"inspect\" and self.state == \"new\":\n            self.state = \"ready\"\n        elif action == \"patch\" and self.state == \"ready\":\n            self.state = \"done\"\n        done = self.state == \"done\"\n        return [self.state, int(done), done]\n\ndef solve(x):\n    env = Env()\n    env.reset()\n    for action in x:\n        if action == \"reset\":\n            env.reset()\n        elif env.state != \"done\":\n            env.step(action)\n    done = env.state == \"done\"\n    return [env.state, int(done), done]",
      "walk": "An early patch cannot complete the task. The first valid action unlocks the next. Reset after success must clear both the state and the reward.",
      "apply": "Map this small state machine to the OpenEnv guide. Document an observation, an illegal transition, a complete episode and a second reset. Explain which hidden test result stays private.",
      "checks": [
        "assert solve(['patch']) == ['new', 0, False]",
        "assert solve(['inspect', 'patch', 'inspect']) == ['done', 1, True]",
        "assert solve(['inspect', 'patch', 'reset']) == ['new', 0, False]",
        "assert solve(['inspect']) == ['ready', 0, False]"
      ],
      "links": [
        [
          "OpenEnv · First environment",
          "https://huggingface.co/docs/openenv/v0.5.0/guides/first-environment"
        ]
      ],
      "bridge": "Use the OpenEnv tutorial to separate the action type, observation type and server state. Return only the visible issue ID and phase to the agent. Keep the expected patch outcome in the verifier. A second reset must clear both the reward and any cached record.",
      "example": "reset → new\npatch → new (0)\ninspect → ready (0)\npatch → done (1)\nreset → new (0)"
    },
    "read": "08.02"
  },
  "05": {
    "title": "Read a trajectory before scoring it",
    "concept": "A response is one message. A trajectory is the ordered record of actions, tool results and stopping conditions. Pair each result with the call that produced it. A successful final message cannot repair a missing observation.",
    "bug": [
      "pending.discard(key)",
      "pending.add(key)"
    ],
    "healthcare": {
      "task": "The chart retrieval tool emits a call ID followed later by a result with that ID. Return sorted IDs still pending at the end. Ignore duplicate results and unknown IDs. IDs are unique per call.",
      "code": "def solve(x):\n    pending = set()\n    for event, key in x:\n        if event == \"fetch_chart\":\n            pending.add(key)\n        elif event == \"result\":\n            pending.discard(key)\n    return sorted(pending)",
      "walk": "A set supports out-of-order results. discard ignores an ID that has already been consumed. Removing the oldest call instead would misattribute a delayed response.",
      "apply": "Annotate a trace with two overlapping chart requests. Identify the missing result and explain why a final agent message cannot prove completion.",
      "checks": [
        "assert solve([['fetch_chart', 'p7'], ['fetch_chart', 'p8'], ['result', 'p8']]) == ['p7']",
        "assert solve([['result', 'p9']]) == []",
        "assert solve([['fetch_chart', 'p8'], ['fetch_chart', 'p7']]) == ['p7', 'p8']",
        "assert solve([['fetch_chart', 'p7'], ['result', 'p7'], ['result', 'p7']]) == []"
      ],
      "links": [
        [
          "FHIR R4 · DocumentReference",
          "https://hl7.org/fhir/R4/documentreference.html"
        ]
      ],
      "bridge": "Replay this log with a pencil. After the second call two IDs are pending. The result closes only the second one. If the final message says “done”, save it beside the trace and flag the missing chart result before assigning blame. Real trace IDs should be opaque and separate from patient IDs.",
      "example": "fetch_chart(call_a) → fetch_chart(call_b) → result(call_b)\nPending after each event: {a} → {a, b} → {a}"
    },
    "coding": {
      "task": "The test execution tool emits a call ID followed later by a result with that ID. Return sorted IDs still pending at the end. Ignore duplicate results and unknown IDs. IDs are unique per call.",
      "code": "def solve(x):\n    pending = set()\n    for event, key in x:\n        if event == \"run_tests\":\n            pending.add(key)\n        elif event == \"result\":\n            pending.discard(key)\n    return sorted(pending)",
      "walk": "A set supports out-of-order results. discard ignores an ID that has already been consumed. Removing the oldest call instead would misattribute a delayed response.",
      "apply": "Annotate a trace with two overlapping test jobs. Identify the missing result and explain why a final agent message cannot prove completion.",
      "checks": [
        "assert solve([['run_tests', 'r7'], ['run_tests', 'r8'], ['result', 'r8']]) == ['r7']",
        "assert solve([['result', 'r9']]) == []",
        "assert solve([['run_tests', 'r8'], ['run_tests', 'r7']]) == ['r7', 'r8']",
        "assert solve([['run_tests', 'r7'], ['result', 'r7'], ['result', 'r7']]) == []"
      ],
      "links": [],
      "bridge": "Replay this log with a pencil. After the second call two IDs are pending. The result closes only the second one. If the final message says “done”, save it beside the trace and flag the missing checkout result before assigning blame. Real trace IDs should be opaque and separate from repository IDs.",
      "example": "run_tests(call_a) → run_tests(call_b) → result(call_b)\nPending after each event: {a} → {a, b} → {a}"
    },
    "read": "05.07"
  },
  "06": {
    "title": "Bound the tool loop",
    "concept": "A harness decides which model requests to execute. Check the tool name and budget before dispatch. Each action consumes a turn even when served from cache. Keep a log of executed actions separate from the proposed plan.",
    "bug": [
      "prices[tool] > budget",
      "prices[tool] >= budget"
    ],
    "healthcare": {
      "task": "Given [budget, proposed tools], allow at most three calls. lookup costs 1 and route costs 2. Stop at the first unknown or unaffordable call. Return [executed tools, remaining budget].",
      "code": "def solve(x):\n    budget, plan = x\n    prices = {\"lookup\": 1, \"route\": 2}\n    ran = []\n    for tool in plan[:3]:\n        if tool not in prices or prices[tool] > budget:\n            break\n        budget -= prices[tool]\n        ran.append(tool)\n    return [ran, budget]",
      "walk": "A budget of three exactly covers one of each action. A strict greater-than comparison admits that last call without allowing a negative balance.",
      "apply": "Show the proposed and executed trace for a long chart. Preserve the task and newest result when shortening context. Compare the cost and errors of a cheap first pass with escalation for uncertain cases.",
      "checks": [
        "assert solve([3, ['lookup', 'route']]) == [['lookup', 'route'], 0]",
        "assert solve([1, ['route', 'lookup']]) == [[], 1]",
        "assert solve([5, ['lookup', 'lookup', 'lookup', 'lookup']]) == [['lookup', 'lookup', 'lookup'], 2]",
        "assert solve([3, ['bad', 'lookup']]) == [[], 3]"
      ],
      "links": [
        [
          "FHIR R4 · DocumentReference",
          "https://hl7.org/fhir/R4/documentreference.html"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Keep the original referral ID and instruction pinned. When a long note exceeds the window, retain the most recent tool result and save older events outside the prompt for replay. A cheap first pass costs one unit per case. Escalating two of ten cases at four more units each costs 18 units, versus 40 for always escalating. Compare errors on the same ten before choosing.",
      "example": ""
    },
    "coding": {
      "task": "Given [budget, proposed tools], allow at most three calls. read costs 1 and test costs 2. Stop at the first unknown or unaffordable call. Return [executed tools, remaining budget].",
      "code": "def solve(x):\n    budget, plan = x\n    prices = {\"read\": 1, \"test\": 2}\n    ran = []\n    for tool in plan[:3]:\n        if tool not in prices or prices[tool] > budget:\n            break\n        budget -= prices[tool]\n        ran.append(tool)\n    return [ran, budget]",
      "walk": "A budget of three exactly covers one of each action. A strict greater-than comparison admits that last call without allowing a negative balance.",
      "apply": "Show the proposed and executed trace for a long build log. Preserve the task and newest result when shortening context. Compare the cost and errors of a cheap first pass with escalation for uncertain cases.",
      "checks": [
        "assert solve([3, ['read', 'test']]) == [['read', 'test'], 0]",
        "assert solve([1, ['test', 'read']]) == [[], 1]",
        "assert solve([5, ['read', 'read', 'read', 'read']]) == [['read', 'read', 'read'], 2]",
        "assert solve([3, ['bad', 'read']]) == [[], 3]"
      ],
      "links": [
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ]
      ],
      "bridge": "Keep the original issue ID and instruction pinned. When a long test log exceeds the window, retain the most recent tool result and save older events outside the prompt for replay. A cheap first pass costs one unit per case. Escalating two of ten cases at four more units each costs 18 units, versus 40 for always escalating. Compare errors on the same ten before choosing.",
      "example": ""
    },
    "read": "06.02"
  },
  "07": {
    "title": "Measure misses and false alarms",
    "concept": "Precision asks how many positive predictions were correct. Recall asks how many actual positives were found. Excluding abstentions can inflate both, so report coverage alongside them. Here recall is conditional on scored predictions. A missing prediction stays in the coverage denominator.",
    "bug": [
      "ratio(tp, predicted)",
      "ratio(tp, actual)"
    ],
    "healthcare": {
      "task": "Rows are [reviewed label, predicted label]. A 1 means needs administrative review. A prediction of -1 means abstain. Return [precision, recall, coverage], rounded to three decimals. Use 0 for an empty denominator in this exercise.",
      "code": "def solve(x):\n    scored = [(truth, pred) for truth, pred in x if pred != -1]\n    tp = sum(t == p == 1 for t, p in scored)\n    predicted = sum(p == 1 for _, p in scored)\n    actual = sum(t == 1 for t, _ in scored)\n\n    def ratio(a, b):\n        return round(a / b, 3) if b else 0\n\n    return [ratio(tp, predicted), ratio(tp, actual),\n            ratio(len(scored), len(x))]",
      "walk": "One true positive and one false alarm yield 0.5 precision. If the only other positive was deferred, conditional recall can still be 1. That is why coverage and deferred positives deserve separate reporting.",
      "apply": "Give the confusion counts and coverage for two sites. Compare a baseline and candidate on the same IDs. Explain what happens to recall if every deferred positive counts as a miss.",
      "checks": [
        "assert solve([[1, 1], [0, 1], [1, -1]]) == [0.5, 1, 0.667]",
        "assert solve([[1, -1]]) == [0, 0, 0]",
        "assert solve([[1, 0], [1, 1]]) == [1, 0.5, 1]",
        "assert solve([]) == [0, 0, 0]"
      ],
      "links": [
        [
          "Precision and recall",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_fscore_support.html"
        ],
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ],
        [
          "Polars · User guide",
          "https://docs.pola.rs/user-guide/"
        ],
        [
          "Bunkerhill · marimo case study",
          "https://marimo.io/blog/case-study-bunkerhill"
        ]
      ],
      "bridge": "The first group below has one true positive, one false positive and one deferred positive. Scored recall is 1. Counting the deferral as a miss lowers recall to 0.5. In Inspect, keep the sample ID with the score so you can join candidates to the baseline. In a separate Python notebook with Polars installed, put your solve function above this example. The two groups should give [0.5, 1.0, 0.667] and [1.0, 0.5, 1.0].",
      "example": "import polars as pl\n\npl.DataFrame({\n    \"site\": [\"A\", \"A\", \"A\", \"B\", \"B\"],\n    \"truth\": [1, 0, 1, 1, 1],\n    \"pred\": [1, 1, -1, 1, 0],\n}).write_parquet(\"synthetic.parquet\")\n\nruns = pl.scan_parquet(\"synthetic.parquet\")\nfor group in [\"A\", \"B\"]:\n    rows = (runs.filter(pl.col(\"site\") == group)\n                .select(\"truth\", \"pred\").collect().rows())\n    print(group, solve(rows))"
    },
    "coding": {
      "task": "Rows are [reviewed label, predicted label]. A 1 means regression detected. A prediction of -1 means abstain. Return [precision, recall, coverage], rounded to three decimals. Use 0 for an empty denominator in this exercise.",
      "code": "def solve(x):\n    scored = [(truth, pred) for truth, pred in x if pred != -1]\n    tp = sum(t == p == 1 for t, p in scored)\n    predicted = sum(p == 1 for _, p in scored)\n    actual = sum(t == 1 for t, _ in scored)\n\n    def ratio(a, b):\n        return round(a / b, 3) if b else 0\n\n    return [ratio(tp, predicted), ratio(tp, actual),\n            ratio(len(scored), len(x))]",
      "walk": "One true positive and one false alarm yield 0.5 precision. If the only other positive was deferred, conditional recall can still be 1. That is why coverage and deferred positives deserve separate reporting.",
      "apply": "Give the confusion counts and coverage for two repositories. Compare a baseline and candidate on the same IDs. Explain what happens to recall if every deferred positive counts as a miss.",
      "checks": [
        "assert solve([]) == [0, 0, 0]",
        "assert solve([[1, 0], [1, 1]]) == [1, 0.5, 1]",
        "assert solve([[1, -1]]) == [0, 0, 0]",
        "assert solve([[1, 1], [0, 1], [1, -1]]) == [0.5, 1, 0.667]"
      ],
      "links": [
        [
          "Precision and recall",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_fscore_support.html"
        ],
        [
          "Polars · Parquet",
          "https://docs.pola.rs/user-guide/io/parquet/"
        ],
        [
          "marimo · Quickstart",
          "https://docs.marimo.io/getting_started/quickstart/"
        ],
        [
          "Polars · User guide",
          "https://docs.pola.rs/user-guide/"
        ]
      ],
      "bridge": "The first group below has one true positive, one false positive and one deferred positive. Scored recall is 1. Counting the deferral as a miss lowers recall to 0.5. In Inspect, keep the sample ID with the score so you can join candidates to the baseline. In a separate Python notebook with Polars installed, put your solve function above this example. The two groups should give [0.5, 1.0, 0.667] and [1.0, 0.5, 1.0].",
      "example": "import polars as pl\n\npl.DataFrame({\n    \"repo\": [\"A\", \"A\", \"A\", \"B\", \"B\"],\n    \"truth\": [1, 0, 1, 1, 1],\n    \"pred\": [1, 1, -1, 1, 0],\n}).write_parquet(\"synthetic.parquet\")\n\nruns = pl.scan_parquet(\"synthetic.parquet\")\nfor group in [\"A\", \"B\"]:\n    rows = (runs.filter(pl.col(\"repo\") == group)\n                .select(\"truth\", \"pred\").collect().rows())\n    print(group, solve(rows))"
    },
    "read": "07.02"
  }
};
