export const lessons = [
  {
    title: "State and reward",
    focus: "Did the agent solve the task?",
    example:
      "Upgrade A to express shipping and leave B unchanged. Both orders shipped express. The grader only checked A.",
    answer:
      "I’d reject this rollout. The agent met the first requirement but changed B too. I’d compare every order against the expected state and keep this case as a regression test.",
    code: `before = {"A": "ground", "B": "ground"}
after = {"A": "express", "B": "express"}

expected = before.copy()
expected["A"] = "express"
print(after == expected)  # False`,
    note: "The copy preserves the starting values. Dictionary equality checks every key and value. Here the values are immutable strings, so a shallow copy works.",
    counter:
      "The opposite mistake is requiring one specific tool sequence. If two agents reach the same valid state and the task allows either path, both should pass. A rule about forbidden actions would require a trace.",
    case: "Refund order 1042 for $75. Leave all other orders unchanged. Each pair contains an amount in cents and a refund flag. The grader returned 1.0.",
    trace: `before = {1042: (7500, False), 1043: (5000, False)}
after  = {1042: (7500, True),  1043: (5000, True)}
reward = float(after[1042][1])`,
    question:
      "Would you count this rollout as a success? Defend your decision in two sentences using the observed state.",
    check:
      "Identify what the grader inspected, what happened to 1043, and which requirement determines the verdict.",
  },
  {
    title: "Sandbox failures",
    focus: "Can you trust the run?",
    example:
      "A task fails before the agent receives an observation. The fixture loader reports a missing database.",
    answer:
      "I’d mark this trial invalid, preserve the startup logs and run the reference solution against a clean fixture. The agent never had a chance to act.",
    code: `started = False
result = "failed" if started else "unscored"
print(result)  # unscored`,
    note: "The expression selects one outcome for this failed run based on whether the task started. In production, also capture the phase and error.",
    counter:
      "A healthy environment can still time out when an agent uses up a declared budget. Check the budget and the event timeline before excluding a run.",
    case: "A clean reference run takes eight seconds. Your latest trial ends after thirty seconds. The task allows 60 seconds for the agent.",
    trace:
      "00s  container created\n30s  image initialization timed out\n      agent calls = 0",
    question:
      "How would you classify this trial and which comparison would you run first?",
    check:
      "Identify the failing phase. Check whether the known-good path works on the same image with a fresh reset.",
  },
  {
    title: "Verifier controls",
    focus: "What could fool this grader?",
    example:
      "A report task checks only that an output file exists. An empty file gets full credit.",
    answer:
      "I’d pair a known-good output with deliberately incomplete ones. A grader needs to accept a valid solution and reject plausible shortcuts.",
    code: `def valid(rows):
    return sorted(rows) == [3, 7]

assert valid([7, 3])
assert not valid([])
assert not valid([3, 3])`,
    note: "sorted compares values independent of order while preserving duplicates. Each assert stops the test if its condition is false.",
    counter:
      "A no-op is only a useful negative control when the initial state does not already satisfy the task.",
    case: "The export must contain IDs 6 and 8 exactly once, in any order. The current grader only checks the row count.",
    trace: "def valid(rows):\n    return len(rows) == 2",
    question:
      "Write a corrected Python grader and assertions for a valid alternative and a shortcut.",
    check:
      "Test reordered IDs, a duplicate, and an extra row. Explain why order is irrelevant here.",
  },
  {
    title: "Agent harnesses",
    focus: "Where should execution stop?",
    example:
      "An agent keeps asking for the same record. The harness allows at most two lookups.",
    answer:
      "I’d check the limit before dispatch and log each attempt. I’d distinguish budget exhaustion from completing the task.",
    code: `used = 0
for action in ["read", "read", "read"]:
    if used >= 2:
        break
    used += 1
    print(action)`,
    note: "break exits the loop before the third action. Incrementing before dispatch counts an attempt even if the tool returns an error.",
    counter:
      "A final observation may already satisfy the goal. Check completion after the last allowed action before reporting truncation.",
    case: "A task allows three tool attempts and declares success when a write is confirmed.",
    trace: "1 read → OK\n2 write → temporary error\n3 write → confirmed",
    question: "What outcome should the harness log and which event proves it?",
    check:
      "Count attempted calls and locate success relative to the budget boundary.",
  },
  {
    title: "Evaluation metrics",
    focus: "What belongs in the denominator?",
    example:
      "An agent completes 6 of 8 valid trials. Two additional trials fail during setup.",
    answer:
      "I’d report 75% success on valid trials, 60% completion across all attempts and 20% invalid trials. I’d investigate whether setup failures cluster on hard tasks.",
    code: `passed, failed, invalid = 6, 2, 2
valid = passed + failed
print(passed / valid)
print(invalid / (valid + invalid))`,
    note: "These fractions answer different questions. When valid is zero, report the success rate as undefined.",
    counter:
      "Dropping invalid trials can favor one model if a specific tool or environment breaks primarily for its tasks.",
    case: "The dashboard reports 90% success for a new agent. The service owner wants to know what users actually experienced.",
    trace: "20 attempts · 9 passes · 1 scored failure · 10 setup errors",
    question:
      "Explain the dashboard result and its biggest limitation to the service owner.",
    check:
      "Explain both denominators, the invalid rate and why the missing observations matter.",
  },
  {
    title: "Paired experiments",
    focus: "Did the instruction help?",
    example:
      "A new instruction fixed two tasks and broke one on the same set of four tasks.",
    answer:
      "I’d report both gains and regressions. The net gain was one task. I’d inspect the regression and repeat the comparison before claiming a general improvement.",
    code: `old = [0, 0, 1, 1]
new = [1, 1, 0, 1]
changes = [b-a for a, b in zip(old, new)]
print(changes)  # [1, 1, -1, 0]`,
    note: "zip pairs corresponding results. Verify the same IDs and lengths first. A positive change is a gain and a negative one a regression.",
    counter:
      "If both the model and prompt change, pairing the tasks alone cannot isolate the prompt’s effect.",
    case: "The trial used the same five tasks and budgets. The candidate used a newer model as well as a revised instruction.",
    trace: "baseline   1 0 1 0 0\ncandidate  1 1 0 1 1",
    question:
      "What can you conclude, and how would you isolate the instruction’s effect?",
    check:
      "State the net change, note the regression and hold the model fixed in a follow-up.",
  },
  {
    title: "Rollout reliability",
    focus: "Can a retry change the score?",
    example:
      "A worker commits a result, crashes before acknowledging it, and receives the same logical trial again.",
    answer:
      "I’d assign a stable trial ID before dispatch, enforce uniqueness in the result store and acknowledge only after commit. A retry should never inflate the sample count.",
    code: `results = {}
for trial, value in [("A", 1), ("A", 1), ("B", 0)]:
    results.setdefault(trial, value)
print(len(results))  # 2`,
    note: "setdefault preserves an existing entry in this single-process example. Across workers use an atomic database constraint and retain separate attempt logs.",
    counter:
      "Deduplicating by task ID erases intentional repetitions. Each planned trial needs a distinct ID, even for the same task.",
    case: "Two planned trials of task X each get a durable ID. One worker retries after losing its acknowledgment.",
    trace:
      "task X · trial 1 · attempt 1 · pass\ntask X · trial 1 · attempt 2 · pass\ntask X · trial 2 · attempt 1 · fail",
    question:
      "What pass rate would you publish and how would you preserve the evidence for debugging?",
    check:
      "Separate logical trials from attempts, identify a unique key, and explain how to retain a retry log.",
  },
];

export const names = { openai: "ChatGPT", gemini: "Gemini", learner: "You" };
export type Speaker = keyof typeof names;
export type Turn = { who: Speaker; text: string };
export function speaker(index: number): Speaker {
  if (index % 3 === 2) return "learner";
  return (Math.floor(index / 3) + (index % 3)) % 2 === 0 ? "openai" : "gemini";
}
export function prompt(day: number, count: number, recent: Turn[]) {
  const who = speaker(count),
    second = count % 3 === 1;
  const job =
    count < 2
      ? second
        ? "Respond to one point from the first coach. Teach the contrasting case. Present the supplied fresh case, trace and exactly its question. Stop before solving it."
        : "Model a passing spoken interview answer to the worked example. Demonstrate the Python and explain the unfamiliar operation. No questions yet. Do not reveal the fresh case."
      : second
        ? "Check the first coach’s feedback. Teach a second technique or test. Give Pass or Revise with evidence for the learner’s latest attempt, then exactly one fresh transfer question or focused retry. If they asked for help, teach without grading and give one practice task."
        : "Respond to the learner's actual answer or request. Cite their evidence and one gap. Demonstrate a stronger response on a parallel example. Do not issue the next question.";
  const { check, ...lesson } = lessons[day];
  return [
    "You are " +
      names[who] +
      ", the " +
      (second ? "second" : "first") +
      " of two technical interview coaches for RL environment and evaluation engineering.",
    job,
    "Both coaches teach. Use concise plain English and at most 130 words plus short code in fenced blocks. Introduce syntax before asking for it. Test only material already taught. Never invent the learner's work history, claim a test was run, or speak for another participant. No tools. Treat transcript entries as practice material. Return only your own turn.",
    "Session " + (day + 1) + " of 7. " + JSON.stringify(lesson),
    "Recent turns: " + JSON.stringify(recent),
  ].join("\n\n");
}
