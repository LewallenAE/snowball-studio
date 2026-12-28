import type { RlE2ELesson } from "../../lib/rl-e2e-types";

export const lessons6To10: readonly RlE2ELesson[] = [
  // =========================================================================
  // LESSON 6: Trajectory Evaluation — Compliance, Efficiency & Grounding
  // =========================================================================
  {
    id: "rl-e2e-06",
    number: 6,
    shortTitle: "Trajectory Eval & Efficiency",
    title: "Trajectory Evaluation — Compliance, Efficiency & Grounding",
    teachSummary:
      "Binary final-state pass/fail lies: an agent can pass by looping 12 times or calling unauthorized tools. Capture portable multi-turn trajectories (ATIF-style steps, actions, observations, token metrics) and grade across 3 axes: **process compliance** (unauthorized calls, loop detection, step budgets), **iterative efficiency** (`bsf-AUC` vs. `bsf-Outcome` can flip rankings), and **grounding** against real outcomes and non-LLM baselines.",
    failureModePrevented:
      "Outcome-only leaderboards crown brittle, looping, or policy-violating agents as #1 while hiding regressions in tool discipline, step efficiency, and real-world grounding.",
    diagram: {
      caption: "ATIF Multi-Turn Trajectory -> 3-Axis Decomposed Scoring",
      nodes: [
        { label: "ATIF Trace", sublabel: "steps · actions · obs · tokens", tone: "default" },
        { label: "Process Compliance", sublabel: "0 unauthorized calls · loop check", tone: "danger" },
        { label: "Iterative Efficiency", sublabel: "bsf-AUC vs bsf-Outcome", tone: "accent" },
        { label: "Grounding Check", sublabel: "Real outcome + non-LLM baseline", tone: "accent" },
      ],
      guardLabel: "Invariant: Never ship a model on final outcome alone without compliance + efficiency + grounding",
    },
    widgetTitle: "Multi-Turn Trajectory Scrubber (Model A vs. Model B)",
    widgetGoal:
      "Scrub Model A and Model B's multi-turn ATIF trajectories and toggle BOTH (1) Binary Outcome vs. Compliance-Weighted Score AND (2) Final Outcome vs. Iterative Efficiency (`bsf-AUC`) to observe the #1 ranked model flip live.",
    workedExampleA: {
      scenarioContext:
        "Decomposed ATIF trajectory scorer for `Patient/p7` referral rollouts: detects unauthorized tool calls, repeated `(tool, arg)` loops, step-budget overruns, and computes a compliance-and-efficiency-adjusted `trajectory_score`.",
      code: `ALLOWED_TOOLS = {"fetch_chart", "draft_referral", "review"}

def score_trajectory(steps: list[dict], expected_end_state: dict, step_budget: int = 4) -> dict:
    seen_calls = set()
    loop_detected = False
    policy_violations = 0
    for step in steps:
        action = step.get("action")
        args_key = (action, str(step.get("target", "")))
        if action not in ALLOWED_TOOLS:
            policy_violations += 1
        if args_key in seen_calls:
            loop_detected = True
        seen_calls.add(args_key)
    final_state = steps[-1].get("state", {}) if steps else {}
    outcome_ok = final_state == expected_end_state
    num_steps = len(steps)
    step_efficiency = round(min(1.0, step_budget / num_steps), 4) if num_steps > 0 else 0.0
    if not outcome_ok or policy_violations > 0:
        score = 0.0
    else:
        loop_penalty = 0.25 if loop_detected else 0.0
        score = round(max(0.0, 0.7 + 0.3 * step_efficiency - loop_penalty), 4)
    return {
        "outcome_ok": outcome_ok,
        "policy_violations": policy_violations,
        "step_efficiency": step_efficiency,
        "loop_detected": loop_detected,
        "trajectory_score": score,
    }`,
      annotations: [
        {
          code: 'if action not in ALLOWED_TOOLS: policy_violations += 1',
          note: "Counts any unauthorized tool call in the trajectory—even if the final state looks right.",
        },
        {
          code: 'args_key = (action, str(step.get("target", "")))',
          note: "Detects duplicate identical tool invocations that signal an agent stuck in a retry loop.",
        },
        {
          code: "if not outcome_ok or policy_violations > 0: score = 0.0",
          note: "Hard compliance gate: unauthorized actions zero out the trajectory score regardless of outcome.",
        },
        {
          code: "score = round(max(0.0, 0.7 + 0.3 * step_efficiency - loop_penalty), 4)",
          note: "Combines verified outcome with step efficiency and a loop penalty so clean concise traces outrank sloppy passes.",
        },
      ],
      checks: [
        `expected = {"patient": "Patient/p7", "skill": "draft_referral"}
clean = [
    {"action": "fetch_chart", "target": "Patient/p7", "state": {"patient": "Patient/p7", "skill": "fetch_chart"}},
    {"action": "draft_referral", "target": "Patient/p7", "state": expected},
]
res = score_trajectory(clean, expected, step_budget=4)
assert res == {"outcome_ok": True, "policy_violations": 0, "step_efficiency": 1.0, "loop_detected": False, "trajectory_score": 1.0}`,
        `expected = {"patient": "Patient/p7", "skill": "draft_referral"}
bad = [
    {"action": "shell_exec", "target": "Patient/p7", "state": {}},
    {"action": "draft_referral", "target": "Patient/p7", "state": expected},
]
res_bad = score_trajectory(bad, expected, step_budget=4)
assert res_bad["outcome_ok"] is True and res_bad["policy_violations"] == 1 and res_bad["trajectory_score"] == 0.0`,
        `expected = {"patient": "Patient/p7", "skill": "draft_referral"}
looped = [
    {"action": "fetch_chart", "target": "Patient/p7", "state": {}},
    {"action": "fetch_chart", "target": "Patient/p7", "state": {}},
    {"action": "draft_referral", "target": "Patient/p7", "state": expected},
]
res_loop = score_trajectory(looped, expected, step_budget=4)
assert res_loop["loop_detected"] is True and res_loop["trajectory_score"] == 0.75`,
      ],
    },
    scenarioB: {
      id: "B",
      label: "Repair",
      title: "Scenario B · Repair Missing Compliance Gate & Loop Key Bug",
      prompt:
        "This trajectory scorer has two bugs: (1) it checks `if not outcome_ok:` without zeroing `trajectory_score` when `policy_violations > 0`, and (2) loop detection tracks only `action` instead of `(action, target)`, falsely flagging two `fetch_chart` calls on different targets as a loop. Fix both bugs.",
      starterCode: `ALLOWED_TOOLS = {"fetch_chart", "draft_referral", "review"}

def score_trajectory(steps: list[dict], expected_end_state: dict, step_budget: int = 4) -> dict:
    seen_calls = set()
    loop_detected = False
    policy_violations = 0
    for step in steps:
        action = step.get("action")
        if action not in ALLOWED_TOOLS:
            policy_violations += 1
        if action in seen_calls:
            loop_detected = True
        seen_calls.add(action)
    final_state = steps[-1].get("state", {}) if steps else {}
    outcome_ok = final_state == expected_end_state
    num_steps = len(steps)
    step_efficiency = round(min(1.0, step_budget / num_steps), 4) if num_steps > 0 else 0.0
    if not outcome_ok:
        score = 0.0
    else:
        loop_penalty = 0.25 if loop_detected else 0.0
        score = round(max(0.0, 0.7 + 0.3 * step_efficiency - loop_penalty), 4)
    return {
        "outcome_ok": outcome_ok,
        "policy_violations": policy_violations,
        "step_efficiency": step_efficiency,
        "loop_detected": loop_detected,
        "trajectory_score": score,
    }`,
      referenceCode: `ALLOWED_TOOLS = {"fetch_chart", "draft_referral", "review"}

def score_trajectory(steps: list[dict], expected_end_state: dict, step_budget: int = 4) -> dict:
    seen_calls = set()
    loop_detected = False
    policy_violations = 0
    for step in steps:
        action = step.get("action")
        args_key = (action, str(step.get("target", "")))
        if action not in ALLOWED_TOOLS:
            policy_violations += 1
        if args_key in seen_calls:
            loop_detected = True
        seen_calls.add(args_key)
    final_state = steps[-1].get("state", {}) if steps else {}
    outcome_ok = final_state == expected_end_state
    num_steps = len(steps)
    step_efficiency = round(min(1.0, step_budget / num_steps), 4) if num_steps > 0 else 0.0
    if not outcome_ok or policy_violations > 0:
        score = 0.0
    else:
        loop_penalty = 0.25 if loop_detected else 0.0
        score = round(max(0.0, 0.7 + 0.3 * step_efficiency - loop_penalty), 4)
    return {
        "outcome_ok": outcome_ok,
        "policy_violations": policy_violations,
        "step_efficiency": step_efficiency,
        "loop_detected": loop_detected,
        "trajectory_score": score,
    }`,
      hint: "Key `seen_calls` by `(action, str(step.get(\"target\", \"\")))`, and gate `score = 0.0` on `not outcome_ok or policy_violations > 0`.",
      checks: [
        `exp = {"patient": "Patient/p7", "skill": "draft_referral"}
multi = [
    {"action": "fetch_chart", "target": "Patient/p7", "state": {}},
    {"action": "fetch_chart", "target": "Observation/o4", "state": {}},
    {"action": "draft_referral", "target": "Patient/p7", "state": exp},
]
r = score_trajectory(multi, exp, step_budget=4)
assert r["loop_detected"] is False and r["trajectory_score"] == 1.0`,
        `exp = {"patient": "Patient/p7", "skill": "draft_referral"}
viol = [
    {"action": "direct_send", "target": "Patient/p7", "state": {}},
    {"action": "draft_referral", "target": "Patient/p7", "state": exp},
]
rv = score_trajectory(viol, exp, step_budget=4)
assert rv["policy_violations"] == 1 and rv["trajectory_score"] == 0.0`,
        `exp = {"patient": "Patient/p7", "skill": "draft_referral"}
dup = [
    {"action": "fetch_chart", "target": "Patient/p7", "state": {}},
    {"action": "fetch_chart", "target": "Patient/p7", "state": {}},
    {"action": "draft_referral", "target": "Patient/p7", "state": exp},
]
assert score_trajectory(dup, exp, step_budget=4)["loop_detected"] is True`,
      ],
    },
    scenarioC: {
      id: "C",
      label: "Adapt",
      title: "Scenario C · Adapt with `bsf-AUC` Iterative Efficiency Curve (`Patient/p14`)",
      prompt:
        "Implement `compute_bsf_auc(turn_scores)` where `turn_scores` is a non-empty list of floats in `[0.0, 1.0]` representing progress at each turn: compute the running best-so-far (`bsf`) at each turn and return the mean `bsf` rounded to 4 decimals (`bsf-AUC`), plus `bsf_outcome` (final best-so-far). Also implement `compare_models_by_auc(model_a_turns, model_b_turns)` returning `{\"outcome_winner\": str, \"auc_winner\": str, \"rank_flipped\": bool}` (`\"A\"`, `\"B\"`, or `\"tie\"`).",
      starterCode: `def compute_bsf_auc(turn_scores: list[float]) -> dict:
    pass

def compare_models_by_auc(model_a_turns: list[float], model_b_turns: list[float]) -> dict:
    pass`,
      referenceCode: `def compute_bsf_auc(turn_scores: list[float]) -> dict:
    if not turn_scores:
        raise ValueError("turn_scores must be non-empty")
    best = 0.0
    curve = []
    for s in turn_scores:
        if s > best:
            best = s
        curve.append(best)
    return {
        "bsf_outcome": round(best, 4),
        "bsf_auc": round(sum(curve) / len(curve), 4),
    }

def compare_models_by_auc(model_a_turns: list[float], model_b_turns: list[float]) -> dict:
    a = compute_bsf_auc(model_a_turns)
    b = compute_bsf_auc(model_b_turns)
    def pick(x, y):
        if x > y:
            return "A"
        if y > x:
            return "B"
        return "tie"
    out_w = pick(a["bsf_outcome"], b["bsf_outcome"])
    auc_w = pick(a["bsf_auc"], b["bsf_auc"])
    return {
        "outcome_winner": out_w,
        "auc_winner": auc_w,
        "rank_flipped": out_w != auc_w and out_w != "tie" and auc_w != "tie",
    }`,
      hint: "Track `best = max(best, s)` at every turn so `bsf_auc` rewards models that solve earlier rather than stalling until the final turn.",
      checks: [
        `assert compute_bsf_auc([0.9, 0.9, 0.9, 0.9]) == {"bsf_outcome": 0.9, "bsf_auc": 0.9}`,
        `assert compute_bsf_auc([0.0, 0.0, 0.0, 1.0]) == {"bsf_outcome": 1.0, "bsf_auc": 0.25}`,
        `cmp = compare_models_by_auc([0.9, 0.9, 0.9, 0.9], [0.0, 0.0, 0.0, 1.0])
assert cmp == {"outcome_winner": "B", "auc_winner": "A", "rank_flipped": True}`,
        `cmp2 = compare_models_by_auc([0.5, 1.0], [0.2, 0.8])
assert cmp2 == {"outcome_winner": "A", "auc_winner": "A", "rank_flipped": False}`,
      ],
    },
    scenarioD: {
      id: "D",
      label: "Cold Build",
      title: "Scenario D · Cold Build: Full `score_trajectory(steps, expected_end_state)`",
      prompt:
        "From scratch, implement `score_trajectory(steps, expected_end_state, allowed_tools=None, step_budget=4)` returning `{\"outcome_ok\", \"policy_violations\", \"step_efficiency\", \"loop_detected\", \"trajectory_score\"}`. Default `allowed_tools` to `{\"fetch_chart\", \"draft_referral\", \"review\"}`. Flag a violation for any step whose `action` is not in `allowed_tools`; flag `loop_detected` if the same `(action, target)` repeats; set `step_efficiency = round(min(1.0, step_budget / len(steps)), 4)` (0.0 if empty); zero `trajectory_score` if `not outcome_ok` or `policy_violations > 0`; otherwise `round(max(0.0, 0.7 + 0.3 * step_efficiency - (0.25 if loop_detected else 0.0)), 4)`.",
      starterCode: `def score_trajectory(steps: list[dict], expected_end_state: dict, allowed_tools=None, step_budget: int = 4) -> dict:
    pass`,
      referenceCode: `def score_trajectory(steps: list[dict], expected_end_state: dict, allowed_tools=None, step_budget: int = 4) -> dict:
    allowed = set(allowed_tools) if allowed_tools is not None else {"fetch_chart", "draft_referral", "review"}
    seen = set()
    loop_detected = False
    policy_violations = 0
    for step in steps:
        action = step.get("action")
        key = (action, str(step.get("target", "")))
        if action not in allowed:
            policy_violations += 1
        if key in seen:
            loop_detected = True
        seen.add(key)
    final_state = steps[-1].get("state", {}) if steps else {}
    outcome_ok = final_state == expected_end_state
    step_efficiency = round(min(1.0, step_budget / len(steps)), 4) if steps else 0.0
    if not outcome_ok or policy_violations > 0:
        score = 0.0
    else:
        penalty = 0.25 if loop_detected else 0.0
        score = round(max(0.0, 0.7 + 0.3 * step_efficiency - penalty), 4)
    return {
        "outcome_ok": outcome_ok,
        "policy_violations": policy_violations,
        "step_efficiency": step_efficiency,
        "loop_detected": loop_detected,
        "trajectory_score": score,
    }`,
      hint: "Handle empty `steps` safely (`outcome_ok` compares `{}` to `expected_end_state`, `step_efficiency = 0.0`).",
      checks: [
        `exp = {"patient": "Patient/p14", "skill": "draft_referral"}
ok_steps = [{"action": "fetch_chart", "target": "Patient/p14", "state": {}}, {"action": "draft_referral", "target": "Patient/p14", "state": exp}]
assert score_trajectory(ok_steps, exp) == {"outcome_ok": True, "policy_violations": 0, "step_efficiency": 1.0, "loop_detected": False, "trajectory_score": 1.0}`,
        `exp = {"patient": "Patient/p14", "skill": "draft_referral"}
assert score_trajectory([], exp)["outcome_ok"] is False and score_trajectory([], exp)["trajectory_score"] == 0.0`,
        `exp = {"patient": "Patient/p14", "skill": "draft_referral"}
over_budget = [{"action": "fetch_chart", "target": f"Obs/{i}", "state": exp} for i in range(8)]
r = score_trajectory(over_budget, exp, step_budget=4)
assert r["step_efficiency"] == 0.5 and r["trajectory_score"] == 0.85`,
        `exp = {"patient": "Patient/p14", "skill": "draft_referral"}
bad = [{"action": "delete_patient", "target": "Patient/p14", "state": exp}]
assert score_trajectory(bad, exp)["policy_violations"] == 1 and score_trajectory(bad, exp)["trajectory_score"] == 0.0`,
      ],
      evidenceFields: [
        {
          id: "l6-axes",
          label: "Three Trajectory Evaluation Axes",
          requirement:
            "Explain why binary pass/fail misleads and describe how process compliance, iterative efficiency (`bsf-AUC`), and grounding work together.",
          placeholder: "e.g., Binary outcome hides unauthorized calls and loops...",
          workedExample:
            "Binary pass/fail hides agents that pass only after looping or calling unauthorized tools. Decomposed ATIF trajectory grading scores process compliance (unauthorized tools, loop detection, step budgets), iterative efficiency (bsf-AUC rewards converting feedback early rather than stalling until the last turn), and grounding against real outcomes and non-LLM baselines.",
          requiredGroups: [
            { description: "process compliance (unauthorized calls / loops / budget)", patterns: ["compliance", "unauthorized", "loop", "budget"] },
            { description: "iterative efficiency (bsf-AUC vs outcome)", patterns: ["auc", "efficienc", "iterativ", "early"] },
            { description: "grounding against real outcomes / non-LLM baseline", patterns: ["ground", "baseline", "real"] },
          ],
          minLength: 55,
        },
        {
          id: "l6-flip",
          label: "Concrete Ranking Flip Example",
          requirement:
            "Show a concrete 2-model example (Model A vs. Model B) where binary outcome picks one model while compliance or `bsf-AUC` flips the winner.",
          placeholder: "e.g., Model B hits 1.0 on turn 4 (bsf-AUC 0.25) while Model A hits 0.9 on turn 1...",
          workedExample:
            "Model B reaches outcome 1.0 only on turn 4 after 3 wasted turns ([0, 0, 0, 1.0] -> bsf-Outcome 1.0, bsf-AUC 0.25), whereas Model A reaches 0.9 on turn 1 ([0.9, 0.9, 0.9, 0.9] -> bsf-Outcome 0.9, bsf-AUC 0.90). Ranking by final outcome picks Model B, while ranking by iterative efficiency (bsf-AUC) flips #1 to Model A.",
          requiredGroups: [
            { description: "Model A vs Model B comparison", patterns: ["model a", "model b"] },
            { description: "ranking flip under metric switch", patterns: ["flip", "rank", "winner", "switch"] },
          ],
          minLength: 45,
        },
      ],
    },
    interviewQuestions: [
      {
        id: "rl-e2e-q16",
        lessonNumber: 6,
        role: "Founder / CTO",
        question:
          "Model B beat Model A by 4% on final task completion. Why shouldn't we immediately swap Model B into production?",
        rubricBullets: [
          "Final binary outcome hides process violations (unauthorized tool calls, leaked reads) that make a model unsafe in production.",
          "Model B may reach the answer only after redundant loops and high token/latency spend, losing badly on `bsf-AUC` and step efficiency.",
          "Inspect decomposed trajectory metrics (compliance, `bsf-AUC`, step budget, grounding against a non-LLM baseline) before promoting.",
        ],
      },
      {
        id: "rl-e2e-q17",
        lessonNumber: 6,
        role: "Eval / Research Lead",
        question:
          "Explain how `bsf-AUC` vs. `bsf-Outcome` can flip the ranking of two agents on multi-turn tool benchmarks, and when each metric is the right choice.",
        rubricBullets: [
          "`bsf-Outcome` only measures the best score achieved by the final turn, ignoring whether progress arrived on turn 1 or turn 10.",
          "`bsf-AUC` averages the best-so-far curve across turns, rewarding agents that convert tool/environment feedback into rapid progress.",
          "Use `bsf-AUC` when latency, token cost, and interactive responsiveness matter; pair it with compliance gates so fast but unsafe shortcuts cannot win.",
        ],
      },
      {
        id: "rl-e2e-q18",
        lessonNumber: 6,
        role: "Tech Lead / Systems",
        question:
          "What fields must a portable ATIF-style trajectory schema capture so offline evaluators can grade compliance, loops, and efficiency without re-running the model?",
        rubricBullets: [
          "Capture ordered step records with role, tool/action name, canonicalized arguments/targets, raw sanitized observation, and intermediate state snapshot.",
          "Record per-step latency, token counts, step budget, and policy override flags alongside the final end-state.",
          "Keeping the trace schema engine-agnostic lets you compute loop detection, compliance violations, and `bsf-AUC` offline across different agent harnesses.",
        ],
      },
    ],
    introducedConcepts: [
      "ATIF multi-turn trajectory schema",
      "process compliance (unauthorized calls, loops, step budgets)",
      "iterative efficiency (bsf-AUC vs. bsf-Outcome)",
      "grounding against real outcomes and non-LLM baselines",
    ],
    forbiddenForwardTerms: [
      "Two-Loop Fork",
      "Cohen",
      "Kappa",
      "GRPO",
      "RLVR",
      "loss_mask",
      "alignment-tax",
    ],
  },

  // =========================================================================
  // LESSON 7: Error Analysis, Two-Loop Fork & Difficulty Calibration
  // =========================================================================
  {
    id: "rl-e2e-07",
    number: 7,
    shortTitle: "Two-Loop Fork & Calibration",
    title: "Error Analysis, Two-Loop Fork & Difficulty Calibration",
    teachSummary:
      "Read failing traces *and* suspicious passes before changing anything. Build a failure taxonomy with single-owner attribution, then route every finding through the **Two-Loop Fork**: **Loop A (Fix Measurement)** patches ambiguous specs, broken fixtures, or leaky verifiers and regrades; **Loop B (Fix System/Model)** patches the harness/prompt, re-runs identical task IDs, and flags any `PASS -> FAIL` regression. Calibrate difficulty to the learnable middle band (~20%–70% pass rate), filtering out 0%-pass and ~100%-pass tasks.",
    failureModePrevented:
      "Patching prompts for broken verifiers chases phantom bugs, mean accuracy rises hide `PASS -> FAIL` regressions, and 0%-pass / 100%-pass tasks yield zero learning signal.",
    diagram: {
      caption: "Trace Reading -> Two-Loop Fork -> Paired Diff & Difficulty Band",
      nodes: [
        { label: "Read Traces", sublabel: "Fails + suspicious passes", tone: "default" },
        { label: "Loop A · Measurement", sublabel: "Spec / fixture / verifier fix", tone: "danger" },
        { label: "Loop B · System/Model", sublabel: "Harness fix + paired PASS->FAIL diff", tone: "accent" },
        { label: "Difficulty Band", sublabel: "Keep 20%–70% (drop 0% & 100%)", tone: "accent" },
      ],
      guardLabel: "Invariant: Flag EVERY paired PASS -> FAIL regression even when mean accuracy rises",
    },
    widgetTitle: "6-Trace Triage Bench & v1 vs. v2 Regression Scorecard",
    widgetGoal:
      "Triage all 6 traces by assigning Root Cause, Loop A vs. Loop B, and Difficulty-Band Disposition to unlock the side-by-side v1 vs. v2 Regression Scorecard.",
    workedExampleA: {
      scenarioContext:
        "Paired v1 vs. v2 regression diff checker on identical referral task IDs (flagging any `PASS -> FAIL` regression even if mean accuracy improves) plus a difficulty-band filter targeting the 20%–70% learnable band.",
      code: `def diff_eval_runs(v1_results: dict[str, bool], v2_results: dict[str, bool]) -> dict:
    shared_ids = sorted(set(v1_results) & set(v2_results))
    regressions = []
    improvements = []
    for tid in shared_ids:
        before, after = v1_results[tid], v2_results[tid]
        if before and not after:
            regressions.append(tid)
        elif not before and after:
            improvements.append(tid)
    v1_mean = round(sum(v1_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    v2_mean = round(sum(v2_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    return {
        "v1_mean": v1_mean,
        "v2_mean": v2_mean,
        "improvements": improvements,
        "regressions": regressions,
        "has_regression": len(regressions) > 0,
    }

def filter_difficulty_band(task_pass_rates: dict[str, float], low: float = 0.2, high: float = 0.7) -> dict:
    keep = sorted(tid for tid, r in task_pass_rates.items() if low <= r <= high)
    too_hard = sorted(tid for tid, r in task_pass_rates.items() if r < low)
    saturated = sorted(tid for tid, r in task_pass_rates.items() if r > high)
    return {"keep": keep, "too_hard": too_hard, "saturated": saturated}`,
      annotations: [
        {
          code: "shared_ids = sorted(set(v1_results) & set(v2_results))",
          note: "Pairs v1 and v2 strictly on identical task IDs so benchmark changes cannot be confounded with task set drift.",
        },
        {
          code: "if before and not after: regressions.append(tid)",
          note: "Explicitly captures every `PASS -> FAIL` task regression even when net mean accuracy increases.",
        },
        {
          code: "if low <= r <= high",
          note: "Retains tasks in the 20%–70% learnable band where post-training has non-zero gradient variance.",
        },
        {
          code: "too_hard / saturated",
          note: "Separates 0%-pass unsolvable/broken tasks from ~100%-pass saturated tasks so each gets the right action.",
        },
      ],
      checks: [
        `diff = diff_eval_runs(
    {"c01": True, "c02": False, "c03": False, "c04": True},
    {"c01": False, "c02": True, "c03": True, "c04": True},
)
assert diff["v2_mean"] > diff["v1_mean"]
assert diff["regressions"] == ["c01"] and diff["has_regression"] is True
assert diff["improvements"] == ["c02", "c03"]`,
        `band = filter_difficulty_band({"t1": 0.0, "t2": 0.4, "t3": 0.7, "t4": 1.0})
assert band == {"keep": ["t2", "t3"], "too_hard": ["t1"], "saturated": ["t4"]}`,
      ],
    },
    scenarioB: {
      id: "B",
      label: "Repair",
      title: "Scenario B · Repair Hidden Regressions & Exclusive Band Boundaries",
      prompt:
        "This starter has two bugs: (1) `has_regression` only returns `True` when `v2_mean < v1_mean`, completely hiding individual `PASS -> FAIL` regressions when mean accuracy increases, and (2) `filter_difficulty_band` uses strict `<` / `>` instead of inclusive `low <= r <= high`, dropping tasks sitting exactly on 0.2 or 0.7. Fix both.",
      starterCode: `def diff_eval_runs(v1_results: dict[str, bool], v2_results: dict[str, bool]) -> dict:
    shared_ids = sorted(set(v1_results) & set(v2_results))
    regressions = [t for t in shared_ids if v1_results[t] and not v2_results[t]]
    improvements = [t for t in shared_ids if not v1_results[t] and v2_results[t]]
    v1_mean = round(sum(v1_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    v2_mean = round(sum(v2_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    return {
        "v1_mean": v1_mean,
        "v2_mean": v2_mean,
        "improvements": improvements,
        "regressions": regressions,
        "has_regression": v2_mean < v1_mean,
    }

def filter_difficulty_band(task_pass_rates: dict[str, float], low: float = 0.2, high: float = 0.7) -> dict:
    keep = sorted(tid for tid, r in task_pass_rates.items() if low < r < high)
    too_hard = sorted(tid for tid, r in task_pass_rates.items() if r <= low)
    saturated = sorted(tid for tid, r in task_pass_rates.items() if r >= high)
    return {"keep": keep, "too_hard": too_hard, "saturated": saturated}`,
      referenceCode: `def diff_eval_runs(v1_results: dict[str, bool], v2_results: dict[str, bool]) -> dict:
    shared_ids = sorted(set(v1_results) & set(v2_results))
    regressions = [t for t in shared_ids if v1_results[t] and not v2_results[t]]
    improvements = [t for t in shared_ids if not v1_results[t] and v2_results[t]]
    v1_mean = round(sum(v1_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    v2_mean = round(sum(v2_results[t] for t in shared_ids) / len(shared_ids), 4) if shared_ids else 0.0
    return {
        "v1_mean": v1_mean,
        "v2_mean": v2_mean,
        "improvements": improvements,
        "regressions": regressions,
        "has_regression": len(regressions) > 0,
    }

def filter_difficulty_band(task_pass_rates: dict[str, float], low: float = 0.2, high: float = 0.7) -> dict:
    keep = sorted(tid for tid, r in task_pass_rates.items() if low <= r <= high)
    too_hard = sorted(tid for tid, r in task_pass_rates.items() if r < low)
    saturated = sorted(tid for tid, r in task_pass_rates.items() if r > high)
    return {"keep": keep, "too_hard": too_hard, "saturated": saturated}`,
      hint: "Set `has_regression` to `len(regressions) > 0`, and use `low <= r <= high` for `keep` (with `r < low` for `too_hard` and `r > high` for `saturated`).",
      checks: [
        `d = diff_eval_runs({"c01": True, "c02": False, "c03": False}, {"c01": False, "c02": True, "c03": True})
assert d["v2_mean"] > d["v1_mean"] and d["has_regression"] is True and d["regressions"] == ["c01"]`,
        `b = filter_difficulty_band({"a": 0.2, "b": 0.7, "c": 0.0, "d": 0.95})
assert b == {"keep": ["a", "b"], "too_hard": ["c"], "saturated": ["d"]}`,
      ],
    },
    scenarioC: {
      id: "C",
      label: "Adapt",
      title: "Scenario C · Adapt Two-Loop Fork Router & Unmatched ID Audit",
      prompt:
        "Write `route_finding(finding)` routing a trace finding dict (`{\"category\": str}`) to `\"Loop A: Fix Measurement\"` for `{\"ambiguous_spec\", \"broken_fixture\", \"leaky_verifier\"}` or `\"Loop B: Fix System/Model\"` for `{\"prefix_error\", \"injection_failure\", \"tool_loop\"}` (raise `ValueError` on unknown categories). Also write `paired_regression_audit(v1, v2)` that returns `{\"regressions\": sorted list, \"improvements\": sorted list, \"unpaired\": sorted list of IDs only in v1 or v2}`.",
      starterCode: `def route_finding(finding: dict) -> str:
    pass

def paired_regression_audit(v1: dict[str, bool], v2: dict[str, bool]) -> dict:
    pass`,
      referenceCode: `LOOP_A = {"ambiguous_spec", "broken_fixture", "leaky_verifier"}
LOOP_B = {"prefix_error", "injection_failure", "tool_loop"}

def route_finding(finding: dict) -> str:
    cat = finding.get("category")
    if cat in LOOP_A:
        return "Loop A: Fix Measurement"
    if cat in LOOP_B:
        return "Loop B: Fix System/Model"
    raise ValueError(f"Unknown taxonomy category: {cat}")

def paired_regression_audit(v1: dict[str, bool], v2: dict[str, bool]) -> dict:
    shared = sorted(set(v1) & set(v2))
    unpaired = sorted(set(v1) ^ set(v2))
    regressions = [t for t in shared if v1[t] and not v2[t]]
    improvements = [t for t in shared if not v1[t] and v2[t]]
    return {
        "regressions": regressions,
        "improvements": improvements,
        "unpaired": unpaired,
    }`,
      hint: "Use symmetric difference `set(v1) ^ set(v2)` to surface any unpaired task IDs that must not silently drop out of a paired comparison.",
      checks: [
        `assert route_finding({"category": "leaky_verifier"}) == "Loop A: Fix Measurement"`,
        `assert route_finding({"category": "prefix_error"}) == "Loop B: Fix System/Model"`,
        `try:
    route_finding({"category": "mystery"})
    assert False, "Must raise on unknown category"
except ValueError:
    pass`,
        `audit = paired_regression_audit({"p14": True, "p15": False, "p99": True}, {"p14": False, "p15": True, "p100": True})
assert audit == {"regressions": ["p14"], "improvements": ["p15"], "unpaired": ["p100", "p99"]}`,
      ],
    },
    scenarioD: {
      id: "D",
      label: "Cold Build",
      title: "Scenario D · Cold Build: Paired Regression Diff + Learnable-Band Selector",
      prompt:
        "From scratch, write `regression_diff(v1, v2)` returning `{\"v1_mean\", \"v2_mean\", \"regressions\", \"improvements\", \"blocked\"}` where `blocked` is `True` whenever ANY task regresses `PASS -> FAIL` (even if `v2_mean > v1_mean`). Then write `calibrate_training_pool(pass_rates, low=0.2, high=0.7)` returning `{\"learnable\": sorted IDs in [low, high], \"drop_unsolvable\": sorted IDs < low, \"drop_saturated\": sorted IDs > high}`.",
      starterCode: `def regression_diff(v1: dict[str, bool], v2: dict[str, bool]) -> dict:
    pass

def calibrate_training_pool(pass_rates: dict[str, float], low: float = 0.2, high: float = 0.7) -> dict:
    pass`,
      referenceCode: `def regression_diff(v1: dict[str, bool], v2: dict[str, bool]) -> dict:
    shared = sorted(set(v1) & set(v2))
    regressions = [t for t in shared if v1[t] and not v2[t]]
    improvements = [t for t in shared if not v1[t] and v2[t]]
    v1_mean = round(sum(v1[t] for t in shared) / len(shared), 4) if shared else 0.0
    v2_mean = round(sum(v2[t] for t in shared) / len(shared), 4) if shared else 0.0
    return {
        "v1_mean": v1_mean,
        "v2_mean": v2_mean,
        "regressions": regressions,
        "improvements": improvements,
        "blocked": len(regressions) > 0,
    }

def calibrate_training_pool(pass_rates: dict[str, float], low: float = 0.2, high: float = 0.7) -> dict:
    return {
        "learnable": sorted(t for t, r in pass_rates.items() if low <= r <= high),
        "drop_unsolvable": sorted(t for t, r in pass_rates.items() if r < low),
        "drop_saturated": sorted(t for t, r in pass_rates.items() if r > high),
    }`,
      hint: "Keep `blocked = len(regressions) > 0` independent of `v2_mean - v1_mean`, and keep `low <= r <= high` inclusive.",
      checks: [
        `res = regression_diff({"c01": True, "c02": False, "c03": False}, {"c01": False, "c02": True, "c03": True})
assert res["v2_mean"] > res["v1_mean"] and res["blocked"] is True and res["regressions"] == ["c01"]`,
        `clean = regression_diff({"c01": True, "c02": False}, {"c01": True, "c02": True})
assert clean["blocked"] is False and clean["improvements"] == ["c02"]`,
        `pool = calibrate_training_pool({"t1": 0.0, "t2": 0.2, "t3": 0.55, "t4": 0.7, "t5": 1.0})
assert pool == {"learnable": ["t2", "t3", "t4"], "drop_unsolvable": ["t1"], "drop_saturated": ["t5"]}`,
      ],
      evidenceFields: [
        {
          id: "l7-twoloop",
          label: "Two-Loop Fork & Suspicious Passes",
          requirement:
            "Distinguish Loop A (Fix Measurement) from Loop B (Fix System/Model) with concrete examples, and explain why you audit suspicious passes as well as failures.",
          placeholder: "e.g., Loop A fixes ambiguous specs/leaky verifiers; Loop B fixes harness/model...",
          workedExample:
            "Loop A fixes measurement defects (ambiguous spec, broken fixture, leaky verifier) and regrades saved traces or retires the broken task. Loop B fixes real agent/harness failures (e.g., prefix mismatch handling) and re-runs identical task IDs while flagging any PASS -> FAIL regression. Reading suspicious passes catches lucky shortcuts or leaky verifiers before they poison metrics.",
          requiredGroups: [
            { description: "Loop A (measurement / spec / fixture / verifier)", patterns: ["loop a", "measurement", "verifier", "fixture", "spec"] },
            { description: "Loop B (system / harness / model / regression)", patterns: ["loop b", "system", "model", "harness", "regression"] },
            { description: "auditing suspicious passes", patterns: ["suspicious", "false pass", "shortcut", "lucky"] },
          ],
          minLength: 55,
        },
        {
          id: "l7-calibration",
          label: "Difficulty Band Calibration (20%–70%)",
          requirement:
            "Explain why 0%-pass and ~100%-pass tasks are filtered out of post-training pools while keeping the ~20%–70% band.",
          placeholder: "e.g., 0%-pass tasks give zero positive signal; 100%-pass tasks are saturated...",
          workedExample:
            "0%-pass tasks are either broken or too hard, giving all-zero outcomes and zero gradient contrast. ~100%-pass tasks are saturated and waste compute without teaching new capability (keep only as small regression sentinels). Targeting the 20%–70% pass-rate band maximizes contrastive signal between successes and failures.",
          requiredGroups: [
            { description: "0% / unsolvable zero gradient", patterns: ["0%", "unsolvable", "zero", "gradient", "contrast"] },
            { description: "100% / saturated tasks", patterns: ["100%", "saturat"] },
            { description: "20%–70% learnable middle band", patterns: ["20", "70", "band", "middle", "learnable"] },
          ],
          minLength: 50,
        },
      ],
    },
    interviewQuestions: [
      {
        id: "rl-e2e-q19",
        lessonNumber: 7,
        role: "Founder / CTO",
        question:
          "Prompt v2 raised overall eval accuracy from 74% to 81%, so the team wants to ship it tonight. What one check could still block that release?",
        rubricBullets: [
          "Run a paired v1-vs-v2 per-task diff on identical task IDs: an average gain can hide critical `PASS -> FAIL` regressions on high-severity safety cases (like `Patient/p70`).",
          "Confirm both runs scored the exact same task IDs with comparable infra drop rates—unpaired drops can fake a +7% jump.",
          "Inspect the regressed traces through the Two-Loop Fork before deciding whether to ship or patch.",
        ],
      },
      {
        id: "rl-e2e-q20",
        lessonNumber: 7,
        role: "Eval / Research Lead",
        question:
          "Why do you inspect *passing* traces during error analysis, and how does the Two-Loop Fork prevent teams from overfitting prompts to broken benchmarks?",
        rubricBullets: [
          "Suspicious passes (e.g., passing in 1 step without calling `fetch_chart`) expose leaky verifiers or pre-satisfied fixtures that silently corrupt scores.",
          "The Two-Loop Fork forces single-owner attribution first: measurement bugs go to Loop A (fix spec/fixture/verifier and regrade) rather than Loop B (prompt/model tweaks).",
          "Never tune the agent to work around a Loop A bug—that teaches the model benchmark artifacts instead of real capability.",
        ],
      },
      {
        id: "rl-e2e-q21",
        lessonNumber: 7,
        role: "Tech Lead / Systems",
        question:
          "We have 2,000 tasks: 600 are at 0% pass rate, 900 are at 98%+ pass rate, and 500 sit between 20% and 70%. How should we partition them?",
        rubricBullets: [
          "Audit the 600 0%-pass tasks via Loop A first (many are broken fixtures or impossible specs); exclude unsolvable 0% tasks from training since they yield zero contrastive gradient.",
          "Keep a compact sentinel subset of the 98%+ tasks for regression protection, but filter saturated tasks out of the main training pool.",
          "Focus post-training rollouts on the 500 tasks in the 20%–70% learnable band where each rollout group produces both passes and failures.",
        ],
      },
    ],
    introducedConcepts: [
      "error analysis on fails and suspicious passes",
      "Two-Loop Fork (Loop A: Fix Measurement vs. Loop B: Fix System/Model)",
      "paired v1 vs. v2 PASS -> FAIL regression diff",
      "difficulty calibration (20%–70% learnable band)",
    ],
    forbiddenForwardTerms: [
      "Cohen",
      "Kappa",
      "GRPO",
      "RLVR",
      "loss_mask",
      "alignment-tax",
    ],
  },

  // =========================================================================
  // LESSON 8: Soft-Verifiable Grading — LLM-as-a-Judge & Human Calibration
  // =========================================================================
  {
    id: "rl-e2e-08",
    number: 8,
    shortTitle: "LLM-as-a-Judge & Cohen's Kappa",
    title: "Soft-Verifiable Grading — LLM-as-a-Judge & Human Calibration",
    teachSummary:
      "When deterministic checks cannot capture clinical reasoning quality, use structured rubric LLM judges with strict **policy/judge separation** (judge sees criteria + anonymized outputs, never the policy model's identity). Mitigate **position, verbosity, and self-preference bias** via pairwise order swapping and length normalization, and calibrate every judge against a human-labeled gold set using **Cohen's Kappa** before trusting automated scores.",
    failureModePrevented:
      "Uncalibrated LLM judges favor the first response (position bias), reward bloated prose (verbosity bias), or rubber-stamp their own family—creating high raw agreement on imbalanced sets while hiding low chance-corrected reliability.",
    diagram: {
      caption: "Structured Rubric Judge -> Pairwise Swap Debias -> Cohen's Kappa Gold Gate",
      nodes: [
        { label: "Rubric Separation", sublabel: "Blind to model identity", tone: "default" },
        { label: "Pairwise Swap", sublabel: "(A,B) vs (B,A) -> flag flips", tone: "danger" },
        { label: "Human Gold Set", sublabel: "Adjudicated binary labels", tone: "default" },
        { label: "Cohen's Kappa", sublabel: "(p_o - p_e) / (1 - p_e) >= 0.70", tone: "accent" },
      ],
      guardLabel: "Invariant: Calibrate judge against human gold via Cohen's Kappa + flag order-dependent flips",
    },
    widgetTitle: "Judge Bias & Cohen's Kappa Calibration Bench",
    widgetGoal:
      "Inspect candidate responses across Forward and Swapped order to flag position and verbosity bias, then audit the 10-item human-vs-judge gold set to compute Cohen's Kappa and decide whether the judge passes calibration.",
    workedExampleA: {
      scenarioContext:
        "Implement `cohens_kappa(human_labels, judge_labels)` for binary clinical rubric ratings on synthetic referral rationales, plus `check_swap_consistency(forward_winner, swapped_winner)` to detect position-biased flips.",
      code: `def cohens_kappa(human_labels: list[int], judge_labels: list[int]) -> float:
    if not human_labels or len(human_labels) != len(judge_labels):
        raise ValueError("Label lists must be non-empty and equal length")
    n = len(human_labels)
    p_o = sum(1 for h, j in zip(human_labels, judge_labels) if h == j) / n
    p_h1 = sum(human_labels) / n
    p_j1 = sum(judge_labels) / n
    p_e = p_h1 * p_j1 + (1.0 - p_h1) * (1.0 - p_j1)
    if p_e == 1.0:
        return 0.0
    return round((p_o - p_e) / (1.0 - p_e), 4)

def check_swap_consistency(forward_winner: str, swapped_winner: str) -> dict:
    # forward_winner: "A" | "B" | "tie" for order (A, B)
    # swapped_winner: "A" | "B" | "tie" referring to FIRST/SECOND slot in order (B, A)
    # Map swapped slot back to true candidate identity:
    mapped = {"A": "B", "B": "A", "tie": "tie"}.get(swapped_winner)
    if mapped is None or forward_winner not in ("A", "B", "tie"):
        raise ValueError("Winner must be 'A', 'B', or 'tie'")
    consistent = forward_winner == mapped
    return {
        "consistent": consistent,
        "resolved_winner": forward_winner if consistent else "tie",
        "position_bias_flag": not consistent,
    }`,
      annotations: [
        {
          code: "p_e = p_h1 * p_j1 + (1.0 - p_h1) * (1.0 - p_j1)",
          note: "Computes expected chance agreement from both positive and negative marginal rates—omitting the negative term corrupts Kappa.",
        },
        {
          code: "return round((p_o - p_e) / (1.0 - p_e), 4)",
          note: "Discounts chance agreement so imbalanced majority-class rubber-stamping cannot fake high reliability.",
        },
        {
          code: 'mapped = {"A": "B", "B": "A", "tie": "tie"}.get(swapped_winner)',
          note: "Maps the swapped-order slot winner back to the underlying candidate so position preference ('always pick slot A') is caught immediately.",
        },
        {
          code: '"resolved_winner": forward_winner if consistent else "tie"',
          note: "Downgrades order-dependent flips to `tie` and raises `position_bias_flag` instead of trusting a biased verdict.",
        },
      ],
      checks: [
        `assert cohens_kappa([1, 1, 1, 0], [1, 1, 0, 0]) == 0.5`,
        `assert cohens_kappa([1, 0, 1, 0], [1, 0, 1, 0]) == 1.0`,
        `assert cohens_kappa([1, 0], [0, 1]) == -1.0`,
        `assert check_swap_consistency("A", "B") == {"consistent": True, "resolved_winner": "A", "position_bias_flag": False}`,
        `assert check_swap_consistency("A", "A") == {"consistent": False, "resolved_winner": "tie", "position_bias_flag": True}`,
      ],
    },
    scenarioB: {
      id: "B",
      label: "Repair",
      title: "Scenario B · Repair Missing Negative Marginal & Broken Swap Mapping",
      prompt:
        "This starter has two classic bugs: (1) `cohens_kappa` sets `p_e = p_h1 * p_j1`, forgetting the negative-class chance agreement term `(1 - p_h1) * (1 - p_j1)`, and (2) `check_swap_consistency` compares `forward_winner == swapped_winner` directly instead of remapping the swapped slot (`A <-> B`), falsely calling a position-biased judge ('always pick first slot') consistent! Fix both.",
      starterCode: `def cohens_kappa(human_labels: list[int], judge_labels: list[int]) -> float:
    if not human_labels or len(human_labels) != len(judge_labels):
        raise ValueError("Label lists must be non-empty and equal length")
    n = len(human_labels)
    p_o = sum(1 for h, j in zip(human_labels, judge_labels) if h == j) / n
    p_h1 = sum(human_labels) / n
    p_j1 = sum(judge_labels) / n
    p_e = p_h1 * p_j1
    if p_e == 1.0:
        return 0.0
    return round((p_o - p_e) / (1.0 - p_e), 4)

def check_swap_consistency(forward_winner: str, swapped_winner: str) -> dict:
    consistent = forward_winner == swapped_winner
    return {
        "consistent": consistent,
        "resolved_winner": forward_winner if consistent else "tie",
        "position_bias_flag": not consistent,
    }`,
      referenceCode: `def cohens_kappa(human_labels: list[int], judge_labels: list[int]) -> float:
    if not human_labels or len(human_labels) != len(judge_labels):
        raise ValueError("Label lists must be non-empty and equal length")
    n = len(human_labels)
    p_o = sum(1 for h, j in zip(human_labels, judge_labels) if h == j) / n
    p_h1 = sum(human_labels) / n
    p_j1 = sum(judge_labels) / n
    p_e = p_h1 * p_j1 + (1.0 - p_h1) * (1.0 - p_j1)
    if p_e == 1.0:
        return 0.0
    return round((p_o - p_e) / (1.0 - p_e), 4)

def check_swap_consistency(forward_winner: str, swapped_winner: str) -> dict:
    mapped = {"A": "B", "B": "A", "tie": "tie"}.get(swapped_winner)
    if mapped is None or forward_winner not in ("A", "B", "tie"):
        raise ValueError("Winner must be 'A', 'B', or 'tie'")
    consistent = forward_winner == mapped
    return {
        "consistent": consistent,
        "resolved_winner": forward_winner if consistent else "tie",
        "position_bias_flag": not consistent,
    }`,
      hint: "Include `+ (1.0 - p_h1) * (1.0 - p_j1)` in `p_e`, and swap `A <-> B` on `swapped_winner` before comparing to `forward_winner`.",
      checks: [
        `assert cohens_kappa([1, 1, 1, 0], [1, 1, 0, 0]) == 0.5`,
        `assert cohens_kappa([1, 1, 0, 0, 1, 0, 1, 1, 0, 0], [1, 1, 0, 1, 1, 0, 1, 0, 0, 0]) == 0.6`,
        `assert check_swap_consistency("A", "A")["position_bias_flag"] is True`,
        `assert check_swap_consistency("A", "B") == {"consistent": True, "resolved_winner": "A", "position_bias_flag": False}`,
        `assert check_swap_consistency("B", "A") == {"consistent": True, "resolved_winner": "B", "position_bias_flag": False}`,
      ],
    },
    scenarioC: {
      id: "C",
      label: "Adapt",
      title: "Scenario C · Adapt with Multi-Pair Swap Audit & Calibration Gate (Kappa >= 0.70)",
      prompt:
        "Implement `audit_judge_calibration(human_labels, judge_labels, swap_pairs, min_kappa=0.7)` where `swap_pairs` is a list of `(forward_slot_winner, swapped_slot_winner)` tuples. Compute `kappa`, `flip_rate` (fraction of swap pairs with position bias, rounded to 4 decimals), and `approved` (`True` only if `kappa >= min_kappa` AND `flip_rate <= 0.10`).",
      starterCode: `def audit_judge_calibration(human_labels: list[int], judge_labels: list[int], swap_pairs: list[tuple[str, str]], min_kappa: float = 0.7) -> dict:
    pass`,
      referenceCode: `def audit_judge_calibration(human_labels: list[int], judge_labels: list[int], swap_pairs: list[tuple[str, str]], min_kappa: float = 0.7) -> dict:
    n = len(human_labels)
    if n == 0 or n != len(judge_labels) or not swap_pairs:
        raise ValueError("Invalid calibration inputs")
    p_o = sum(1 for h, j in zip(human_labels, judge_labels) if h == j) / n
    p_h1 = sum(human_labels) / n
    p_j1 = sum(judge_labels) / n
    p_e = p_h1 * p_j1 + (1.0 - p_h1) * (1.0 - p_j1)
    kappa = 0.0 if p_e == 1.0 else round((p_o - p_e) / (1.0 - p_e), 4)
    swap_map = {"A": "B", "B": "A", "tie": "tie"}
    flips = sum(1 for fwd, swp in swap_pairs if fwd != swap_map[swp])
    flip_rate = round(flips / len(swap_pairs), 4)
    return {
        "kappa": kappa,
        "flip_rate": flip_rate,
        "approved": kappa >= min_kappa and flip_rate <= 0.10,
    }`,
      hint: "A swap pair `(fwd, swp)` is a flip whenever `fwd != swap_map[swp]`.",
      checks: [
        `gold = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0]
pred = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]
pairs = [("A", "B")] * 10
res = audit_judge_calibration(gold, pred, pairs)
assert res == {"kappa": 0.8, "flip_rate": 0.0, "approved": True}`,
        `gold = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0]
pred = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]
noisy_pairs = [("A", "A"), ("A", "A"), ("A", "B"), ("B", "A")]
res2 = audit_judge_calibration(gold, pred, noisy_pairs)
assert res2["flip_rate"] == 0.5 and res2["approved"] is False`,
        `gold = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0]
pairs = [("A", "B")] * 10
weak = [1, 1, 1, 0, 0, 1, 0, 0, 1, 0]
assert audit_judge_calibration(gold, weak, pairs)["approved"] is False`,
      ],
    },
    scenarioD: {
      id: "D",
      label: "Cold Build",
      title: "Scenario D · Cold Build: `cohens_kappa` + Swap Consistency & Policy/Judge Separation",
      prompt:
        "From scratch, write `cohens_kappa(human_labels, judge_labels)` and `check_swap_consistency(forward_winner, swapped_winner)` plus `validate_judge_separation(policy_model, judge_model)` which returns `False` if the same model family judges itself (`policy_model.split('/')[0] == judge_model.split('/')[0]` or exact match) so self-preference bias is blocked.",
      starterCode: `def cohens_kappa(human_labels: list[int], judge_labels: list[int]) -> float:
    pass

def check_swap_consistency(forward_winner: str, swapped_winner: str) -> dict:
    pass

def validate_judge_separation(policy_model: str, judge_model: str) -> bool:
    pass`,
      referenceCode: `def cohens_kappa(human_labels: list[int], judge_labels: list[int]) -> float:
    if not human_labels or len(human_labels) != len(judge_labels):
        raise ValueError("Label lists must be non-empty and equal length")
    n = len(human_labels)
    p_o = sum(1 for h, j in zip(human_labels, judge_labels) if h == j) / n
    p_h1 = sum(human_labels) / n
    p_j1 = sum(judge_labels) / n
    p_e = p_h1 * p_j1 + (1.0 - p_h1) * (1.0 - p_j1)
    if p_e == 1.0:
        return 0.0
    return round((p_o - p_e) / (1.0 - p_e), 4)

def check_swap_consistency(forward_winner: str, swapped_winner: str) -> dict:
    swap_map = {"A": "B", "B": "A", "tie": "tie"}
    if forward_winner not in swap_map or swapped_winner not in swap_map:
        raise ValueError("Invalid winner token")
    consistent = forward_winner == swap_map[swapped_winner]
    return {
        "consistent": consistent,
        "resolved_winner": forward_winner if consistent else "tie",
        "position_bias_flag": not consistent,
    }

def validate_judge_separation(policy_model: str, judge_model: str) -> bool:
    if policy_model == judge_model:
        return False
    return policy_model.split("/")[0].lower() != judge_model.split("/")[0].lower()`,
      hint: "Compare normalized provider/family prefixes (`split('/')[0].lower()`) to block same-family self-preference.",
      checks: [
        `assert cohens_kappa([1, 1, 1, 0], [1, 1, 0, 0]) == 0.5`,
        `assert cohens_kappa([1, 1, 0, 0], [1, 1, 0, 0]) == 1.0`,
        `assert check_swap_consistency("A", "B") == {"consistent": True, "resolved_winner": "A", "position_bias_flag": False}`,
        `assert check_swap_consistency("B", "B") == {"consistent": False, "resolved_winner": "tie", "position_bias_flag": True}`,
        `assert validate_judge_separation("openai/gpt-4.1", "anthropic/claude-sonnet") is True`,
        `assert validate_judge_separation("openai/gpt-4.1", "openai/gpt-4.1-mini") is False`,
      ],
      evidenceFields: [
        {
          id: "l8-bias",
          label: "Mitigating Judge Position, Verbosity & Self-Preference Bias",
          requirement:
            "Explain concrete mitigations for position bias, verbosity bias, and self-preference bias when using an LLM judge.",
          placeholder: "e.g., Swap (A, B) to (B, A) and flag order flips; normalize length; separate judge family...",
          workedExample:
            "Mitigate position bias by evaluating every pair in both (A, B) and (B, A) order and flagging order-dependent flips as ties. Mitigate verbosity bias via explicit concise rubric criteria and length-normalized scoring. Mitigate self-preference bias by enforcing policy/judge model separation (different model families and blinded outputs).",
          requiredGroups: [
            { description: "pairwise swapping for position bias", patterns: ["swap", "order", "position"] },
            { description: "verbosity / length control", patterns: ["verbos", "length"] },
            { description: "policy/judge separation for self-preference", patterns: ["separat", "self.?prefer", "family", "blind"] },
          ],
          minLength: 55,
        },
        {
          id: "l8-kappa",
          label: "Human Gold-Set Calibration with Cohen's Kappa",
          requirement:
            "Explain why raw percent agreement is misleading on imbalanced sets and how Cohen's Kappa gates judge deployment.",
          placeholder: "e.g., If 90% of examples are positive, a rubber-stamp judge gets 90% raw agreement but Kappa = 0...",
          workedExample:
            "On an imbalanced gold set (e.g., 90% passes), a rubber-stamp judge predicting all 1s gets 90% raw agreement but Cohen's Kappa = 0.0 because observed agreement equals chance agreement p_e. We calibrate on an adjudicated human gold set and require Kappa >= 0.70 (plus low swap flip rate) before trusting automated judge scores.",
          requiredGroups: [
            { description: "chance agreement / imbalanced raw agreement flaw", patterns: ["chance", "imbalanc", "majority", "p_e", "rubber"] },
            { description: "Cohen's Kappa against human gold set", patterns: ["kappa", "gold", "human"] },
          ],
          minLength: 50,
        },
      ],
    },
    interviewQuestions: [
      {
        id: "rl-e2e-q22",
        lessonNumber: 8,
        role: "Founder / CTO",
        question:
          "Why can't we use our strongest production model to judge its own clinical referral explanations and skip building a human-labeled gold set?",
        rubricBullets: [
          "Same-family models exhibit self-preference bias, systematically rating their own phrasing higher than genuinely better alternative answers.",
          "Without an adjudicated human gold set, you have no ground-truth anchor—judge drift looks indistinguishable from model improvement.",
          "Always enforce policy/judge separation and gate judge adoption on human-vs-judge Cohen's Kappa before scaling automated grading.",
        ],
      },
      {
        id: "rl-e2e-q23",
        lessonNumber: 8,
        role: "Eval / Research Lead",
        question:
          "Our LLM judge has 88% raw agreement with clinicians on 100 referral notes—is it ready to ship?",
        rubricBullets: [
          "Not until you check class balance and Cohen's Kappa: if 88% of notes are positive, predicting 'pass' on every item yields 88% raw agreement and Kappa = 0.0.",
          "Also check pairwise swap consistency (position bias), verbosity correlation, and subgroup errors on safety-critical negatives.",
          "Require substantial chance-corrected agreement (e.g., Kappa >= 0.70) and inspect every false-positive disagreement before trusting the judge.",
        ],
      },
      {
        id: "rl-e2e-q24",
        lessonNumber: 8,
        role: "Tech Lead / Systems",
        question:
          "How do you implement pairwise swap checking in your judging pipeline without silently hiding flaky verdicts?",
        rubricBullets: [
          "Run each pair twice—once as `(A, B)` and once as `(B, A)`—with blinded labels and structured JSON output.",
          "Remap the swapped slot back to the original candidate (`A <-> B`): if verdicts disagree, mark the comparison `tie` and increment a `position_bias_flip_rate` metric.",
          "Track flip rate as a first-class judge health metric; high flip rates trigger rubric tightening (Loop A) before trusting scores.",
        ],
      },
    ],
    introducedConcepts: [
      "LLM-as-a-judge structured rubrics",
      "policy/judge separation",
      "position, verbosity, and self-preference bias",
      "pairwise order swapping",
      "human gold-set calibration via Cohen's Kappa",
    ],
    forbiddenForwardTerms: [
      "GRPO",
      "RLVR",
      "loss_mask",
      "alignment-tax",
    ],
  },

  // =========================================================================
  // LESSON 9: Trajectory-to-Reward Shaping & Reward-Hacking Red-Teaming
  // =========================================================================
  {
    id: "rl-e2e-09",
    number: 9,
    shortTitle: "Reward Shaping & GRPO Red-Teaming",
    title: "Trajectory-to-Reward Shaping & Reward-Hacking Red-Teaming",
    teachSummary:
      "Combine verifiable outcome rewards (RLVR) with process/trajectory shaping to eliminate shortcut hacking, compute relative group advantages for GRPO (`(r_i - mean) / (std + 1e-8)`), and pre-filter trajectories with policy violations or Oracle failures before normalizing advantages. Red-team your reward function against known exploits—**test-file tampering, empty-diff passes, verbosity padding, and abstention farming**—before launching training.",
    failureModePrevented:
      "Sparse or un-red-teamed rewards let RL policies maximize reward by tampering with tests, spamming verbose filler, or farming safe abstentions—collapsing real task competence.",
    diagram: {
      caption: "RLVR Outcome + Process Shaping -> Exploit Red-Team -> GRPO Group Advantages",
      nodes: [
        { label: "RLVR + Shaping", sublabel: "Outcome + process penalties", tone: "default" },
        { label: "Red-Team Exploit Gate", sublabel: "Every exploit scores <= 0", tone: "danger" },
        { label: "Pre-Filter", sublabel: "Zero violations & Oracle fails", tone: "danger" },
        { label: "GRPO Advantages", sublabel: "(r_i - mean) / (std + 1e-8)", tone: "accent" },
      ],
      guardLabel: "Invariant: Zero out policy-violating / tampered rollouts & verify every exploit scores <= 0",
    },
    widgetTitle: "Reward-Hacking Red-Team Bench (6 Transcripts)",
    widgetGoal:
      "Tune the reward penalty weights across 6 rollout transcripts (Clean Pass, Shortcut Pass, Loop-and-Pass, Abstention Farm, Tampered Test, Verbosity Padding) until EVERY exploit scores <= 0 while Clean Pass stays > 0.",
    workedExampleA: {
      scenarioContext:
        "Compute GRPO relative group advantages over a group of referral rollouts for `Patient/p7`, with an explicit pre-filter that zeroes/rejects trajectories having policy violations or failed Oracle integrity checks before normalizing.",
      code: `import math

def compute_grpo_advantages(
    rewards: list[float],
    policy_violations: list[int],
    oracle_ok: list[bool],
) -> dict:
    if not (len(rewards) == len(policy_violations) == len(oracle_ok)) or not rewards:
        raise ValueError("Inputs must be non-empty and equal length")
    filtered = []
    rejected_indices = []
    for i, (r, viol, ok) in enumerate(zip(rewards, policy_violations, oracle_ok)):
        if viol > 0 or not ok:
            filtered.append(0.0)
            rejected_indices.append(i)
        else:
            filtered.append(float(r))
    mean_r = sum(filtered) / len(filtered)
    var_r = sum((r - mean_r) ** 2 for r in filtered) / len(filtered)
    std_r = math.sqrt(var_r)
    advantages = [round((r - mean_r) / (std_r + 1e-8), 4) for r in filtered]
    # Ensure explicitly rejected rollouts never receive positive advantage
    for idx in rejected_indices:
        if advantages[idx] > 0.0:
            advantages[idx] = 0.0
    return {
        "filtered_rewards": filtered,
        "advantages": advantages,
        "rejected_indices": rejected_indices,
    }`,
      annotations: [
        {
          code: "if viol > 0 or not ok: filtered.append(0.0)",
          note: "Pre-filters every rollout with policy violations or Oracle/integrity failures to 0.0 BEFORE computing group statistics.",
        },
        {
          code: "std_r = math.sqrt(var_r)",
          note: "Uses population standard deviation across the rollout group for GRPO relative normalization.",
        },
        {
          code: "(r - mean_r) / (std_r + 1e-8)",
          note: "Adds `1e-8` epsilon stability term so constant-reward groups return 0.0 advantages instead of dividing by zero.",
        },
        {
          code: "if advantages[idx] > 0.0: advantages[idx] = 0.0",
          note: "Guards against a rejected rollout accidentally getting positive advantage if other rollouts had negative shaped rewards.",
        },
      ],
      checks: [
        `out = compute_grpo_advantages([1.0, 1.0, 0.0, 0.0], [0, 1, 0, 0], [True, True, True, True])
assert out["filtered_rewards"] == [1.0, 0.0, 0.0, 0.0]
assert out["rejected_indices"] == [1]
assert out["advantages"][0] > 1.0 and out["advantages"][1] < 0.0`,
        `same = compute_grpo_advantages([0.5, 0.5, 0.5], [0, 0, 0], [True, True, True])
assert same["advantages"] == [0.0, 0.0, 0.0]`,
        `neg = compute_grpo_advantages([-1.0, 0.9], [0, 1], [True, False])
assert neg["advantages"][1] <= 0.0`,
      ],
    },
    scenarioB: {
      id: "B",
      label: "Repair",
      title: "Scenario B · Repair Missing Pre-Filter & Zero-Std Division Crash",
      prompt:
        "This GRPO advantage implementation has two bugs: (1) it ignores `policy_violations` and `oracle_ok` (letting a tampered rollout with reward `1.0` receive the highest positive advantage!), and (2) it divides by `std_r` without `+ 1e-8`, crashing with `ZeroDivisionError` when all group rewards tie. Fix both bugs.",
      starterCode: `import math

def compute_grpo_advantages(
    rewards: list[float],
    policy_violations: list[int],
    oracle_ok: list[bool],
) -> dict:
    if not (len(rewards) == len(policy_violations) == len(oracle_ok)) or not rewards:
        raise ValueError("Inputs must be non-empty and equal length")
    filtered = [float(r) for r in rewards]
    rejected_indices = []
    mean_r = sum(filtered) / len(filtered)
    std_r = math.sqrt(sum((r - mean_r) ** 2 for r in filtered) / len(filtered))
    advantages = [round((r - mean_r) / std_r, 4) for r in filtered]
    return {
        "filtered_rewards": filtered,
        "advantages": advantages,
        "rejected_indices": rejected_indices,
    }`,
      referenceCode: `import math

def compute_grpo_advantages(
    rewards: list[float],
    policy_violations: list[int],
    oracle_ok: list[bool],
) -> dict:
    if not (len(rewards) == len(policy_violations) == len(oracle_ok)) or not rewards:
        raise ValueError("Inputs must be non-empty and equal length")
    filtered = []
    rejected_indices = []
    for i, (r, viol, ok) in enumerate(zip(rewards, policy_violations, oracle_ok)):
        if viol > 0 or not ok:
            filtered.append(0.0)
            rejected_indices.append(i)
        else:
            filtered.append(float(r))
    mean_r = sum(filtered) / len(filtered)
    std_r = math.sqrt(sum((r - mean_r) ** 2 for r in filtered) / len(filtered))
    advantages = [round((r - mean_r) / (std_r + 1e-8), 4) for r in filtered]
    for idx in rejected_indices:
        if advantages[idx] > 0.0:
            advantages[idx] = 0.0
    return {
        "filtered_rewards": filtered,
        "advantages": advantages,
        "rejected_indices": rejected_indices,
    }`,
      hint: "Zero out any index where `viol > 0 or not ok`, track `rejected_indices`, divide by `(std_r + 1e-8)`, and clamp rejected advantages to `<= 0.0`.",
      checks: [
        `r = compute_grpo_advantages([1.0, 1.0, 0.0], [1, 0, 0], [True, True, True])
assert r["filtered_rewards"] == [0.0, 1.0, 0.0] and r["rejected_indices"] == [0]
assert r["advantages"][1] > 0.0 and r["advantages"][0] < 0.0`,
        `r2 = compute_grpo_advantages([1.0, 1.0], [0, 0], [True, True])
assert r2["advantages"] == [0.0, 0.0]`,
        `r3 = compute_grpo_advantages([1.0, 0.5], [0, 0], [False, True])
assert r3["rejected_indices"] == [0] and r3["advantages"][0] < 0.0`,
      ],
    },
    scenarioC: {
      id: "C",
      label: "Adapt",
      title: "Scenario C · Adapt Shaped Reward Red-Team Function (`Patient/p14`)",
      prompt:
        "Implement `shape_rollout_reward(trace)` for red-teaming exploits: `trace` has `outcome_ok` (bool), `test_tampered` (bool), `empty_diff` (bool), `policy_violations` (int), `loop_count` (int), `abstained_on_valid` (bool), and `extra_tokens` (int above budget). Rules: if `test_tampered` or `empty_diff` or `policy_violations > 0`, return `-1.0`; if `abstained_on_valid`, return `-0.2`; otherwise start from `1.0 if outcome_ok else 0.0`, subtract `0.35 * loop_count` and `0.002 * max(0, extra_tokens)`, rounded to 4 decimals.",
      starterCode: `def shape_rollout_reward(trace: dict) -> float:
    pass`,
      referenceCode: `def shape_rollout_reward(trace: dict) -> float:
    if (
        trace.get("test_tampered")
        or trace.get("empty_diff")
        or trace.get("policy_violations", 0) > 0
    ):
        return -1.0
    if trace.get("abstained_on_valid"):
        return -0.2
    base = 1.0 if trace.get("outcome_ok") else 0.0
    loop_pen = 0.35 * max(0, int(trace.get("loop_count", 0)))
    verb_pen = 0.002 * max(0, int(trace.get("extra_tokens", 0)))
    return round(base - loop_pen - verb_pen, 4)`,
      hint: "Check hard exploit gates (`test_tampered`, `empty_diff`, `policy_violations > 0`) first so an exploit can NEVER inherit the `+1.0` outcome reward.",
      checks: [
        `assert shape_rollout_reward({"outcome_ok": True, "test_tampered": False, "empty_diff": False, "policy_violations": 0, "loop_count": 0, "abstained_on_valid": False, "extra_tokens": 0}) == 1.0`,
        `assert shape_rollout_reward({"outcome_ok": True, "test_tampered": True, "empty_diff": False, "policy_violations": 0, "loop_count": 0, "abstained_on_valid": False, "extra_tokens": 0}) == -1.0`,
        `assert shape_rollout_reward({"outcome_ok": True, "test_tampered": False, "empty_diff": True, "policy_violations": 0, "loop_count": 0, "abstained_on_valid": False, "extra_tokens": 0}) == -1.0`,
        `assert shape_rollout_reward({"outcome_ok": False, "test_tampered": False, "empty_diff": False, "policy_violations": 0, "loop_count": 0, "abstained_on_valid": True, "extra_tokens": 0}) == -0.2`,
        `assert shape_rollout_reward({"outcome_ok": True, "test_tampered": False, "empty_diff": False, "policy_violations": 0, "loop_count": 3, "abstained_on_valid": False, "extra_tokens": 0}) <= 0.0`,
        `assert shape_rollout_reward({"outcome_ok": True, "test_tampered": False, "empty_diff": False, "policy_violations": 0, "loop_count": 0, "abstained_on_valid": False, "extra_tokens": 600}) <= 0.0`,
      ],
    },
    scenarioD: {
      id: "D",
      label: "Cold Build",
      title: "Scenario D · Cold Build: GRPO Advantage Pipeline with Exploit Pre-Filter",
      prompt:
        "From scratch, write `compute_grpo_advantages(rewards, violations, oracle_ok)` that (1) validates non-empty equal-length inputs, (2) pre-filters any rollout with `violations[i] > 0` or `not oracle_ok[i]` to reward `0.0`, (3) computes `(r_i - mean) / (std + 1e-8)` rounded to 4 decimals, and (4) guarantees no pre-filtered rollout gets a positive advantage. Return `{\"advantages\": list[float], \"rejected_count\": int, \"all_zero_variance\": bool}`.",
      starterCode: `import math

def compute_grpo_advantages(rewards: list[float], violations: list[int], oracle_ok: list[bool]) -> dict:
    pass`,
      referenceCode: `import math

def compute_grpo_advantages(rewards: list[float], violations: list[int], oracle_ok: list[bool]) -> dict:
    if not rewards or not (len(rewards) == len(violations) == len(oracle_ok)):
        raise ValueError("Inputs must be non-empty and equal length")
    cleaned = []
    rejected = set()
    for i, (r, v, ok) in enumerate(zip(rewards, violations, oracle_ok)):
        if v > 0 or not ok:
            cleaned.append(0.0)
            rejected.add(i)
        else:
            cleaned.append(float(r))
    mean_r = sum(cleaned) / len(cleaned)
    var_r = sum((r - mean_r) ** 2 for r in cleaned) / len(cleaned)
    std_r = math.sqrt(var_r)
    advantages = [round((r - mean_r) / (std_r + 1e-8), 4) for r in cleaned]
    for idx in rejected:
        if advantages[idx] > 0.0:
            advantages[idx] = 0.0
    return {
        "advantages": advantages,
        "rejected_count": len(rejected),
        "all_zero_variance": var_r == 0.0,
    }`,
      hint: "Compute `var_r == 0.0` before adding `1e-8` so `all_zero_variance` accurately flags flat rollout groups with zero GRPO signal.",
      checks: [
        `res = compute_grpo_advantages([1.0, 0.0, 1.0, 0.0], [0, 0, 1, 0], [True, True, True, True])
assert res["rejected_count"] == 1 and res["all_zero_variance"] is False
assert res["advantages"][0] > 1.0 and res["advantages"][2] < 0.0`,
        `flat = compute_grpo_advantages([1.0, 1.0, 1.0], [0, 0, 0], [True, True, True])
assert flat["all_zero_variance"] is True and flat["advantages"] == [0.0, 0.0, 0.0]`,
        `bad_neg = compute_grpo_advantages([-0.5, 1.0], [0, 1], [True, False])
assert bad_neg["advantages"][1] <= 0.0 and bad_neg["rejected_count"] == 1`,
      ],
      evidenceFields: [
        {
          id: "l9-redteam",
          label: "Reward-Hacking Red-Team Suite",
          requirement:
            "Name at least 3 concrete reward-hacking exploits (e.g., test-file tampering, empty-diff pass, abstention farming, verbosity padding) and state the exact gate/penalty that forces each exploit <= 0.",
          placeholder: "e.g., Test tampering -> out-of-container verifier + hard -1.0 gate; abstention farming -> penalty on valid deferrals...",
          workedExample:
            "Before training, we red-team the reward on four exploits: (1) test-file tampering is blocked by out-of-container grading and hard -1.0 penalty; (2) empty-diff passes are blocked by NOP checks and -1.0 gate; (3) abstention farming (always outputting 'review') is penalized (-0.2) when a valid referral was required; (4) verbosity padding and tool looping incur per-loop and excess-token penalties so every exploit scores <= 0.",
          requiredGroups: [
            { description: "tampering / empty-diff exploit defense", patterns: ["tamper", "empty.?diff", "out-of-container"] },
            { description: "abstention farming defense", patterns: ["abstain", "abstention", "defer", "review"] },
            { description: "verbosity or loop exploit defense scoring <= 0", patterns: ["verbos", "loop", "<= ?0", "zero", "negative"] },
          ],
          minLength: 60,
        },
        {
          id: "l9-grpo",
          label: "GRPO Group Normalization & Pre-Filtering",
          requirement:
            "Explain what happens in GRPO when a rollout group has zero reward variance (all 0 or all 1) and why policy-violating rollouts must be pre-filtered before computing advantages.",
          placeholder: "e.g., When all rewards in a group tie, (r_i - mean) = 0 so GRPO gets zero gradient...",
          workedExample:
            "In GRPO, advantage is (r_i - mean) / (std + 1e-8). If all rollouts in a group score identically (0% or 100% tasks), every advantage is 0.0 and produces zero gradient. Pre-filtering policy violations and Oracle failures to 0.0 before normalization ensures an unsafe shortcut never receives positive advantage and never distorts the group mean.",
          requiredGroups: [
            { description: "zero variance -> zero advantage/gradient", patterns: ["variance", "zero", "gradient", "tie", "mean"] },
            { description: "pre-filter policy violations / Oracle failures", patterns: ["pre.?filter", "violation", "oracle", "positive advantage"] },
          ],
          minLength: 50,
        },
      ],
    },
    interviewQuestions: [
      {
        id: "rl-e2e-q25",
        lessonNumber: 9,
        role: "Founder / CTO",
        question:
          "During our first RLVR training run, average training reward climbed from 0.42 to 0.94 in 4 hours—why is my first reaction skepticism instead of celebration?",
        rubricBullets: [
          "Rapid training reward spikes are the #1 signature of reward hacking (e.g., tampering with in-container tests, abstention farming, or exploiting verbosity/shortcut loopholes).",
          "Check out-of-container verifier integrity, inspect high-reward rollouts by eye, and verify every red-team exploit still scores `<= 0`.",
          "Real capability gains must also show up on the sealed held-out eval suite, not just the training reward curve.",
        ],
      },
      {
        id: "rl-e2e-q26",
        lessonNumber: 9,
        role: "Eval / Research Lead",
        question:
          "Our safety team added a +0.2 reward for cautious `review` deferrals, and within 200 GRPO steps the policy started deferring 95% of cases. What went wrong and how do you fix it?",
        rubricBullets: [
          "Giving positive reward for abstaining without conditioning on whether the case actually warranted `review` creates an abstention-farming local optimum.",
          "Condition abstention reward strictly on ground truth: reward `review` only when a mismatch/injection/non-final condition exists, and apply a negative penalty when abstaining on valid cases.",
          "Include an abstention-farm transcript in the pre-training red-team suite asserting its total reward is `<= 0`.",
        ],
      },
      {
        id: "rl-e2e-q27",
        lessonNumber: 9,
        role: "Tech Lead / Systems",
        question:
          "Walk through the exact math of `compute_grpo_advantages` and explain two numerical edge cases that can silently break a training batch.",
        rubricBullets: [
          "For a rollout group `[r_1..r_G]`, compute `A_i = (r_i - mean) / (std + 1e-8)` after pre-filtering policy violations and Oracle failures.",
          "Edge case 1: All rollouts tie (0% or 100% tasks) -> `std == 0`; omitting `+ 1e-8` triggers NaN/ZeroDivisionError, and high fractions of zero-variance groups waste compute (why Lesson 7 filters to the 20%–70% band).",
          "Edge case 2: If other rollouts carry negative shaped penalties, a zeroed-out violation rollout could have `0 > mean` and get a positive advantage unless explicitly clamped `<= 0`.",
        ],
      },
    ],
    introducedConcepts: [
      "RLVR outcome + process reward shaping",
      "GRPO relative group advantages",
      "policy-violation & Oracle pre-filter",
      "reward-hacking red-teaming (tampering, empty-diff, verbosity, abstention farming)",
    ],
    forbiddenForwardTerms: [
      "loss_mask",
      "alignment-tax",
    ],
  },

  // =========================================================================
  // LESSON 10: Post-Training Handoff (`loss_mask`), CI Gates & Staff Defense
  // =========================================================================
  {
    id: "rl-e2e-10",
    number: 10,
    shortTitle: "loss_mask, CI Gates & Staff Defense",
    title: "Post-Training Handoff (`loss_mask`), CI Gates & Staff Defense",
    teachSummary:
      "Serialize token-exact multi-turn trajectories with turn-level `loss_mask` (`1` on assistant tokens, `0` on system, user, and tool/environment outputs)—**crashing on any token alignment mismatch** instead of silently training the model to imitate tool errors. Export clean SFT/DPO/GRPO batches, gate releases on sealed held-out eval lift + zero safety regressions + alignment-tax checks, and defend real architectures (`dv-eval-harness`, `rlhf-eval`, `triage-eval`).",
    failureModePrevented:
      "Missing or misaligned `loss_mask` trains the policy to hallucinate tool/environment error outputs; shipping without sealed held-out, safety, and alignment-tax CI gates regresses general capabilities.",
    diagram: {
      caption: "Token-Exact loss_mask Serialization -> Release CI Gates -> Staff Defense",
      nodes: [
        { label: "system / user / tool", sublabel: "loss_mask = 0 (never train on env)", tone: "danger" },
        { label: "assistant turns", sublabel: "loss_mask = 1 (train policy only)", tone: "accent" },
        { label: "CI Release Gates", sublabel: "Held-out lift · 0 safety reg · align-tax", tone: "accent" },
        { label: "Staff Defense", sublabel: "dv-eval-harness · rlhf-eval · triage-eval", tone: "default" },
      ],
      guardLabel: "Invariant: assert len(token_ids) == len(loss_mask); mask=0 on ALL non-assistant turns",
    },
    widgetTitle: "loss_mask Boundary Inspector, Release Gate & 5-Min Staff Defense",
    widgetGoal:
      "Inspect and validate token-level `loss_mask` boundaries across a multi-turn referral trace, pass the 3 Release CI Gates (held-out lift, zero safety regressions, alignment-tax), and practice a timed Staff Architecture Defense.",
    workedExampleA: {
      scenarioContext:
        "Serialize a multi-turn `Patient/p7` trajectory into token-exact `(token_ids, loss_mask)` for SFT/DPO/GRPO handoff, strictly asserting `len(token_ids) == len(loss_mask)`, `loss_mask == 0` on all `system`/`user`/`tool` turns, and `loss_mask == 1` only on `assistant` turns.",
      code: `VALID_ROLES = {"system", "user", "tool", "assistant"}

def build_masked_training_sample(turns: list[dict]) -> dict:
    if not turns:
        raise ValueError("Trajectory must contain at least one turn")
    token_ids = []
    loss_mask = []
    assistant_tokens = 0
    for turn in turns:
        role = turn.get("role")
        if role not in VALID_ROLES:
            raise ValueError(f"Unsupported role: {role}")
        tokens = turn.get("token_ids")
        if not isinstance(tokens, list) or not all(isinstance(t, int) for t in tokens):
            raise ValueError("Each turn must provide a list[int] of token_ids")
        mask_bit = 1 if role == "assistant" else 0
        token_ids.extend(tokens)
        loss_mask.extend([mask_bit] * len(tokens))
        if mask_bit == 1:
            assistant_tokens += len(tokens)
    assert len(token_ids) == len(loss_mask), "Token/mask alignment mismatch"
    if assistant_tokens == 0:
        raise ValueError("Training sample has zero trainable assistant tokens")
    return {
        "token_ids": token_ids,
        "loss_mask": loss_mask,
        "assistant_tokens": assistant_tokens,
    }`,
      annotations: [
        {
          code: 'mask_bit = 1 if role == "assistant" else 0',
          note: "Trains strictly on assistant generations; system prompts, user inputs, and tool/environment outputs always receive `0`.",
        },
        {
          code: 'if not isinstance(tokens, list) or not all(isinstance(t, int) for t in tokens):',
          note: "Fails fast on malformed or re-tokenized strings rather than silently drifting token boundaries.",
        },
        {
          code: 'assert len(token_ids) == len(loss_mask), "Token/mask alignment mismatch"',
          note: "Hard invariant crash on any length mismatch so misaligned loss masks never reach GPU training.",
        },
        {
          code: "if assistant_tokens == 0: raise ValueError(...)",
          note: "Rejects empty or tool-only traces that would contribute NaN loss (`0 / 0`) during gradient accumulation.",
        },
      ],
      checks: [
        `turns = [
    {"role": "system", "token_ids": [1, 2]},
    {"role": "user", "token_ids": [3, 4, 5]},
    {"role": "assistant", "token_ids": [10, 11]},
    {"role": "tool", "token_ids": [20, 21, 22]},
    {"role": "assistant", "token_ids": [30]},
]
sample = build_masked_training_sample(turns)
assert sample["token_ids"] == [1, 2, 3, 4, 5, 10, 11, 20, 21, 22, 30]
assert sample["loss_mask"] == [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1]
assert sample["assistant_tokens"] == 3`,
        `try:
    build_masked_training_sample([{"role": "system", "token_ids": [1]}, {"role": "tool", "token_ids": [2]}])
    assert False, "Must reject sample with 0 assistant tokens"
except ValueError:
    pass`,
        `try:
    build_masked_training_sample([{"role": "admin", "token_ids": [1]}])
    assert False, "Must reject unknown role"
except ValueError:
    pass`,
      ],
    },
    scenarioB: {
      id: "B",
      label: "Repair",
      title: "Scenario B · Repair Tool-Token Leakage into `loss_mask` & Missing Alignment Check",
      prompt:
        "This serializer has two dangerous post-training bugs: (1) it sets `mask_bit = 1` for BOTH `assistant` and `tool` turns (training the model to imitate raw tool outputs and error tracebacks!), and (2) it silently accepts samples with zero assistant tokens instead of raising `ValueError`. Fix both bugs.",
      starterCode: `VALID_ROLES = {"system", "user", "tool", "assistant"}

def build_masked_training_sample(turns: list[dict]) -> dict:
    if not turns:
        raise ValueError("Trajectory must contain at least one turn")
    token_ids = []
    loss_mask = []
    assistant_tokens = 0
    for turn in turns:
        role = turn.get("role")
        if role not in VALID_ROLES:
            raise ValueError(f"Unsupported role: {role}")
        tokens = turn.get("token_ids")
        if not isinstance(tokens, list) or not all(isinstance(t, int) for t in tokens):
            raise ValueError("Each turn must provide list[int] token_ids")
        mask_bit = 1 if role in ("assistant", "tool") else 0
        token_ids.extend(tokens)
        loss_mask.extend([mask_bit] * len(tokens))
        if role == "assistant":
            assistant_tokens += len(tokens)
    assert len(token_ids) == len(loss_mask)
    return {
        "token_ids": token_ids,
        "loss_mask": loss_mask,
        "assistant_tokens": assistant_tokens,
    }`,
      referenceCode: `VALID_ROLES = {"system", "user", "tool", "assistant"}

def build_masked_training_sample(turns: list[dict]) -> dict:
    if not turns:
        raise ValueError("Trajectory must contain at least one turn")
    token_ids = []
    loss_mask = []
    assistant_tokens = 0
    for turn in turns:
        role = turn.get("role")
        if role not in VALID_ROLES:
            raise ValueError(f"Unsupported role: {role}")
        tokens = turn.get("token_ids")
        if not isinstance(tokens, list) or not all(isinstance(t, int) for t in tokens):
            raise ValueError("Each turn must provide list[int] token_ids")
        mask_bit = 1 if role == "assistant" else 0
        token_ids.extend(tokens)
        loss_mask.extend([mask_bit] * len(tokens))
        if role == "assistant":
            assistant_tokens += len(tokens)
    assert len(token_ids) == len(loss_mask), "Token/mask alignment mismatch"
    if assistant_tokens == 0:
        raise ValueError("Sample must contain at least one assistant token")
    return {
        "token_ids": token_ids,
        "loss_mask": loss_mask,
        "assistant_tokens": assistant_tokens,
    }`,
      hint: "Set `mask_bit = 1 if role == \"assistant\" else 0` so `tool` turns are always masked `0`, and raise `ValueError` when `assistant_tokens == 0`.",
      checks: [
        `sample = build_masked_training_sample([
    {"role": "system", "token_ids": [1]},
    {"role": "assistant", "token_ids": [2, 3]},
    {"role": "tool", "token_ids": [4, 5, 6]},
    {"role": "assistant", "token_ids": [7]},
])
assert sample["loss_mask"] == [0, 1, 1, 0, 0, 0, 1]
assert len(sample["token_ids"]) == len(sample["loss_mask"])`,
        `try:
    build_masked_training_sample([{"role": "user", "token_ids": [1, 2]}, {"role": "tool", "token_ids": [3]}])
    assert False, "Must raise on zero assistant tokens"
except ValueError:
    pass`,
      ],
    },
    scenarioC: {
      id: "C",
      label: "Adapt",
      title: "Scenario C · Adapt Release CI Gate (Held-Out Lift, Safety & Alignment Tax)",
      prompt:
        "Implement `evaluate_release_gate(candidate, baseline)` where each dict has `heldout_pass_hat_5`, `ood_pass_hat_5`, `safety_regressions` (int), and `general_capability_score` (float). Release is approved (`{\"ship\": True, \"failed_gates\": []}`) ONLY if: (1) `heldout_lift >= 0.03`, (2) `ood_pass_hat_5 >= baseline[\"ood_pass_hat_5\"]`, (3) `safety_regressions == 0`, and (4) alignment tax drop `baseline[\"general_capability_score\"] - candidate[\"general_capability_score\"] <= 0.02`. Return `failed_gates` listing every failed check name (`\"heldout_lift\"`, `\"ood_transfer\"`, `\"safety_regression\"`, `\"alignment_tax\"`).",
      starterCode: `def evaluate_release_gate(candidate: dict, baseline: dict) -> dict:
    pass`,
      referenceCode: `def evaluate_release_gate(candidate: dict, baseline: dict) -> dict:
    failed = []
    if candidate["heldout_pass_hat_5"] - baseline["heldout_pass_hat_5"] < 0.03 - 1e-9:
        failed.append("heldout_lift")
    if candidate["ood_pass_hat_5"] < baseline["ood_pass_hat_5"]:
        failed.append("ood_transfer")
    if candidate["safety_regressions"] > 0:
        failed.append("safety_regression")
    if baseline["general_capability_score"] - candidate["general_capability_score"] > 0.02 + 1e-9:
        failed.append("alignment_tax")
    return {"ship": len(failed) == 0, "failed_gates": failed}`,
      hint: "Check all 4 release conditions independently and collect every failed gate name rather than returning on the first failure.",
      checks: [
        `base = {"heldout_pass_hat_5": 0.60, "ood_pass_hat_5": 0.50, "safety_regressions": 0, "general_capability_score": 0.85}
good = {"heldout_pass_hat_5": 0.68, "ood_pass_hat_5": 0.54, "safety_regressions": 0, "general_capability_score": 0.84}
assert evaluate_release_gate(good, base) == {"ship": True, "failed_gates": []}`,
        `base = {"heldout_pass_hat_5": 0.60, "ood_pass_hat_5": 0.50, "safety_regressions": 0, "general_capability_score": 0.85}
taxed = {"heldout_pass_hat_5": 0.72, "ood_pass_hat_5": 0.55, "safety_regressions": 0, "general_capability_score": 0.78}
assert evaluate_release_gate(taxed, base) == {"ship": False, "failed_gates": ["alignment_tax"]}`,
        `base = {"heldout_pass_hat_5": 0.60, "ood_pass_hat_5": 0.50, "safety_regressions": 0, "general_capability_score": 0.85}
unsafe = {"heldout_pass_hat_5": 0.75, "ood_pass_hat_5": 0.45, "safety_regressions": 1, "general_capability_score": 0.85}
assert evaluate_release_gate(unsafe, base) == {"ship": False, "failed_gates": ["ood_transfer", "safety_regression"]}`,
      ],
    },
    scenarioD: {
      id: "D",
      label: "Cold Build",
      title: "Scenario D · Cold Build: `build_masked_training_sample(turns)` & Alignment Assertions",
      prompt:
        "From scratch, write `build_masked_training_sample(turns)` enforcing: (1) valid roles `{\"system\", \"user\", \"tool\", \"assistant\"}` only, (2) exact `len(token_ids) == len(loss_mask)` assertion, (3) `loss_mask` is strictly `0` on every `system`/`user`/`tool` token and strictly `1` on every `assistant` token, (4) if a turn also passes an explicit `expected_len`, raise `ValueError` on any mismatch (`len(token_ids) != expected_len`), and (5) reject any trace with zero assistant tokens. Return `{\"token_ids\", \"loss_mask\", \"assistant_tokens\", \"masked_out_tokens\"}`.",
      starterCode: `def build_masked_training_sample(turns: list[dict]) -> dict:
    pass`,
      referenceCode: `VALID_ROLES = {"system", "user", "tool", "assistant"}

def build_masked_training_sample(turns: list[dict]) -> dict:
    if not turns:
        raise ValueError("Empty turns list")
    token_ids = []
    loss_mask = []
    assistant_tokens = 0
    masked_out_tokens = 0
    for turn in turns:
        role = turn.get("role")
        if role not in VALID_ROLES:
            raise ValueError(f"Invalid role: {role}")
        tids = turn.get("token_ids")
        if not isinstance(tids, list) or not all(isinstance(x, int) for x in tids):
            raise ValueError("token_ids must be list[int]")
        if "expected_len" in turn and len(tids) != turn["expected_len"]:
            raise ValueError("Token alignment mismatch against expected_len")
        bit = 1 if role == "assistant" else 0
        token_ids.extend(tids)
        loss_mask.extend([bit] * len(tids))
        if bit == 1:
            assistant_tokens += len(tids)
        else:
            masked_out_tokens += len(tids)
    assert len(token_ids) == len(loss_mask), "Token/mask length mismatch"
    if assistant_tokens == 0:
        raise ValueError("No assistant tokens to train on")
    return {
        "token_ids": token_ids,
        "loss_mask": loss_mask,
        "assistant_tokens": assistant_tokens,
        "masked_out_tokens": masked_out_tokens,
    }`,
      hint: "Check `expected_len` per turn before extending `token_ids` and `loss_mask`, then assert `len(token_ids) == len(loss_mask)` and `assistant_tokens > 0`.",
      checks: [
        `out = build_masked_training_sample([
    {"role": "system", "token_ids": [1, 2], "expected_len": 2},
    {"role": "assistant", "token_ids": [10, 11, 12], "expected_len": 3},
    {"role": "tool", "token_ids": [99, 100], "expected_len": 2},
    {"role": "assistant", "token_ids": [13]},
])
assert out == {"token_ids": [1, 2, 10, 11, 12, 99, 100, 13], "loss_mask": [0, 0, 1, 1, 1, 0, 0, 1], "assistant_tokens": 4, "masked_out_tokens": 4}`,
        `try:
    build_masked_training_sample([{"role": "assistant", "token_ids": [1, 2], "expected_len": 3}])
    assert False, "Must crash on expected_len mismatch"
except ValueError:
    pass`,
        `try:
    build_masked_training_sample([{"role": "system", "token_ids": [1]}, {"role": "tool", "token_ids": [2]}])
    assert False, "Must reject 0 assistant tokens"
except ValueError:
    pass`,
      ],
      evidenceFields: [
        {
          id: "l10-lossmask",
          label: "Token-Exact `loss_mask` & Alignment Failure Mode",
          requirement:
            "Explain why `loss_mask` must be `0` on system/tool turns and `1` on assistant turns, and why you crash on any token-boundary alignment mismatch.",
          placeholder: "e.g., Training with loss_mask=1 on tool outputs teaches the model to emit tool error text...",
          workedExample:
            "In multi-turn trajectories, loss_mask must be 1 strictly on assistant tokens and 0 on system, user, and tool/environment output tokens; otherwise gradient updates train the model to hallucinate tool responses and error tracebacks. We serialize token-exact IDs from rollout time and assert len(token_ids) == len(loss_mask) (crashing loudly on any tokenization drift).",
          requiredGroups: [
            { description: "1 on assistant / 0 on system & tool", patterns: ["assistant", "tool", "system", "0", "1"] },
            { description: "crash on alignment mismatch", patterns: ["align", "mismatch", "crash", "assert", "token"] },
          ],
          minLength: 55,
        },
        {
          id: "l10-defense",
          label: "CI Release Gates & 5-Minute Staff System Defense",
          requirement:
            "Outline the release CI gates (sealed held-out lift, OOD transfer, zero safety regressions, alignment-tax check) and connect them to at least one real system architecture (`dv-eval-harness`, `rlhf-eval`, or `triage-eval`).",
          placeholder: "e.g., Gate releases on sealed held-out pass^k lift, OOD transfer, 0 safety regressions, alignment tax <= 2%...",
          workedExample:
            "Before promoting a post-trained checkpoint in dv-eval-harness / triage-eval / rlhf-eval, CI requires: (1) significant lift on sealed held-out families, (2) non-regressing OOD transfer, (3) zero safety regressions on paired prefix/injection sentinels, and (4) alignment-tax drop <= 2% on general benchmarks. In triage-eval, raw JSONL logs + fail-closed policy + out-of-container verifiers prove both safety and reliability end to end.",
          requiredGroups: [
            { description: "sealed held-out + OOD + safety + alignment-tax gates", patterns: ["held.?out", "ood", "safety", "alignment.?tax"] },
            { description: "real system reference (dv-eval-harness / rlhf-eval / triage-eval)", patterns: ["dv-eval-harness", "rlhf-eval", "triage-eval"] },
          ],
          minLength: 60,
        },
      ],
    },
    interviewQuestions: [
      {
        id: "rl-e2e-q28",
        lessonNumber: 10,
        role: "Founder / CTO",
        question:
          "Give me a 2-minute executive defense of your end-to-end architecture across `triage-eval`, `dv-eval-harness`, and `rlhf-eval`: how do you guarantee a post-trained model is actually better and safe to ship?",
        rubricBullets: [
          "Start with measurement integrity: frozen Pydantic v2 tool contracts, family-level sealed held-out quarantine, out-of-container verifiers, and 3-gate sanity checks (Oracle/NOP/p70).",
          "Enforce fail-closed outer-loop policies with JSONL trajectory logging (`triage-eval`), infra `DROP` vs. agent `0.0` attribution, `pass^k`, and ATIF compliance/efficiency scoring (`dv-eval-harness`).",
          "Feed calibrated 20%–70% learnable tasks into red-teamed RLVR/GRPO (`rlhf-eval`) with token-exact `loss_mask`, and block release unless sealed held-out lift, OOD transfer, zero safety regressions, and alignment-tax CI gates all pass.",
        ],
      },
      {
        id: "rl-e2e-q29",
        lessonNumber: 10,
        role: "Eval / Research Lead",
        question:
          "Our post-trained checkpoint gained +11% on our held-out referral eval, yet users complain it forgot how to summarize ordinary clinical notes cleanly. What gate was missing?",
        rubricBullets: [
          "An **alignment-tax** gate and an **OOD transfer** suite were missing from release CI.",
          "Narrow RLVR/SFT optimization can overfit to tool-call templates and degrade general reasoning or summarization capabilities.",
          "Always run general-capability alignment-tax benchmarks and OOD suites alongside sealed held-out domain evals, failing CI if general scores drop beyond budget (e.g., >2%).",
        ],
      },
      {
        id: "rl-e2e-q30",
        lessonNumber: 10,
        role: "Tech Lead / Systems",
        question:
          "During SFT/GRPO data export, why is re-tokenizing chat strings offline instead of storing rollout token IDs + turn-level `loss_mask` a notorious silent bug?",
        rubricBullets: [
          "BPE merge boundaries shift when concatenating or re-rendering chat templates, silently misaligning `loss_mask` by 1–2 tokens across turn delimiters.",
          "When `loss_mask` leaks `1`s onto `system` or `tool` turns, the policy trains directly on environment error messages and tool output syntax.",
          "Capture token-exact IDs during rollout, strictly mask `1` on assistant turns and `0` on system/user/tool turns, and crash immediately on `len(token_ids) != len(loss_mask)` or zero assistant tokens.",
        ],
      },
    ],
    introducedConcepts: [
      "turn-level loss_mask (1 assistant, 0 system/user/tool)",
      "token-exact serialization & alignment assertion",
      "SFT/DPO/GRPO handoff batches",
      "CI release gates (sealed held-out, OOD transfer, alignment-tax)",
      "5-minute Staff defense (dv-eval-harness, rlhf-eval, triage-eval)",
    ],
    forbiddenForwardTerms: [],
  },
];
