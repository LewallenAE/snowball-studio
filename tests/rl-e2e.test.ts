import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import {
  RL_E2E_TRACK_TITLE,
  rlE2ELessons,
} from "../src/content/rl-e2e";
import {
  STAFF_ROLES,
  defaultTrackProgress,
  sanitizeTrackProgress,
} from "../src/lib/rl-e2e-types";
import {
  allChecksPassed,
  checkRlE2EEvidence,
  countMasteredLessons,
  countPracticedInterviews,
  countWords,
  isLessonComplete,
  isLessonUnlocked,
  isScenarioCUnlocked,
  isStepUnlocked,
  pickCapstoneMockQuestions,
  runScenarioChecks,
  validateNoForwardLeakage,
} from "../src/lib/rl-e2e-runner";
import { parseMentorRequest } from "../src/lib/mentor";
import { gradeEvidence } from "../src/lib/grade-evidence";

test("track contains all 10 lessons in literal execution order with concise <=150-word Teach sections", () => {
  assert.equal(
    RL_E2E_TRACK_TITLE,
    "End-to-End RL Env, Trajectory & Post-Training Engineering",
  );
  assert.equal(rlE2ELessons.length, 10);

  const expectedTitles = [
    "Task Spec, Frozen Tool Schemas & Split Quarantine",
    "Resettable Sandbox & Out-of-Container Isolation",
    "Deterministic Verifiers & Harness Sanity Controls",
    "Harness Slice 1 — Fail-Closed Policy & Single-Task Runner",
    "Harness Slice 2 — Async Concurrency, Infra vs. Non-Submit & pass^k",
    "Trajectory Evaluation — Compliance, Efficiency & Grounding",
    "Error Analysis, Two-Loop Fork & Difficulty Calibration",
    "Soft-Verifiable Grading — LLM-as-a-Judge & Human Calibration",
    "Trajectory-to-Reward Shaping & Reward-Hacking Red-Teaming",
    "Post-Training Handoff (`loss_mask`), CI Gates & Staff Defense",
  ];

  rlE2ELessons.forEach((lesson, idx) => {
    assert.equal(lesson.number, idx + 1);
    assert.equal(lesson.title, expectedTitles[idx]);
    const totalTeachWords =
      countWords(lesson.teachSummary) + countWords(lesson.failureModePrevented);
    assert.ok(
      totalTeachWords <= 150,
      `Lesson ${lesson.number} Teach section exceeds 150 words (${totalTeachWords})`,
    );
    assert.ok(lesson.diagram.nodes.length >= 3, `Lesson ${lesson.number} diagram`);
  });
});

test("zero forward-concept leakage across all 10 lessons", () => {
  for (const lesson of rlE2ELessons) {
    const leaked = validateNoForwardLeakage(lesson);
    assert.deepEqual(
      leaked,
      [],
      `Lesson ${lesson.number} leaked forward concept(s): ${leaked.join(", ")}`,
    );
  }
});

test("offline Python runner passes all Worked Example A and Scenario B/C/D reference solutions and catches broken Scenario B starters", () => {
  for (const lesson of rlE2ELessons) {
    // Worked Example A
    const resA = runScenarioChecks(lesson.workedExampleA.code, {
      checks: lesson.workedExampleA.checks,
      prelude: lesson.workedExampleA.prelude,
    });
    assert.ok(
      allChecksPassed(resA, lesson.workedExampleA.checks.length),
      `L${lesson.number} Worked Example A failed: ${JSON.stringify(resA)}`,
    );

    // Scenario B broken starter MUST fail
    const resBBroken = runScenarioChecks(lesson.scenarioB.starterCode, lesson.scenarioB);
    assert.equal(
      allChecksPassed(resBBroken, lesson.scenarioB.checks.length),
      false,
      `L${lesson.number} Scenario B starter should fail before repair`,
    );

    // Scenario B, C, D references MUST pass
    for (const sc of [lesson.scenarioB, lesson.scenarioC, lesson.scenarioD]) {
      const res = runScenarioChecks(sc.referenceCode, sc);
      assert.ok(
        allChecksPassed(res, sc.checks.length),
        `L${lesson.number} Scenario ${sc.id} reference failed: ${JSON.stringify(res)}`,
      );
    }
  }
});

test("pure-Python reference solutions in Lessons 2-10 also pass under real python3", (t) => {
  const probe = spawnSync("python3", ["--version"], { encoding: "utf8" });
  if (probe.error || probe.status !== 0) {
    t.skip("python3 not installed");
    return;
  }
  for (const lesson of rlE2ELessons.slice(1)) {
    const bundles = [
      { name: `L${lesson.number}-A`, code: lesson.workedExampleA.code, checks: lesson.workedExampleA.checks },
      { name: `L${lesson.number}-B`, code: lesson.scenarioB.referenceCode, checks: lesson.scenarioB.checks },
      { name: `L${lesson.number}-C`, code: lesson.scenarioC.referenceCode, checks: lesson.scenarioC.checks },
      { name: `L${lesson.number}-D`, code: lesson.scenarioD.referenceCode, checks: lesson.scenarioD.checks },
    ];
    for (const b of bundles) {
      const script = `${b.code}\n\n${b.checks.join("\n")}\n`;
      const run = spawnSync("python3", ["-c", script], { encoding: "utf8", timeout: 5000 });
      assert.equal(run.status, 0, `${b.name} failed in real python3:\n${run.stderr}`);
    }
  }
});

test("Check evidence · Free validates worked submissions and rejects placeholders or missing concepts", () => {
  for (const lesson of rlE2ELessons) {
    const worked = lesson.scenarioD.evidenceFields.map((f) => f.workedExample);
    const ok = checkRlE2EEvidence(lesson, worked);
    assert.equal(ok.passed, true, `L${lesson.number} worked evidence failed: ${JSON.stringify(ok)}`);

    const empty = checkRlE2EEvidence(lesson, worked.map(() => ""));
    assert.equal(empty.passed, false);
    assert.ok(empty.items.every((i) => !i.passed));

    const placeholder = checkRlE2EEvidence(lesson, worked.map(() => "TODO"));
    assert.equal(placeholder.passed, false);
  }
});

test("strict 4-step sequential mastery gating and lesson-to-lesson unlocking prevent skipping ahead", () => {
  const progress = defaultTrackProgress(rlE2ELessons);
  const l1 = rlE2ELessons[0];
  const lp1 = progress.lessons[l1.id];

  // Initial state: Lesson 1 unlocked, Lesson 2 locked; Step 1 open, Steps 2-4 locked
  assert.equal(isLessonUnlocked(1, rlE2ELessons, progress), true);
  assert.equal(isLessonUnlocked(2, rlE2ELessons, progress), false);
  assert.equal(isStepUnlocked(1, lp1), true);
  assert.equal(isStepUnlocked(2, lp1), false);
  assert.equal(isStepUnlocked(3, lp1), false);
  assert.equal(isStepUnlocked(4, lp1), false);
  assert.equal(isScenarioCUnlocked(lp1), false);

  // Pass Step 1 widget -> unlocks Step 2 only
  lp1.widgetPassed = true;
  assert.equal(isStepUnlocked(2, lp1), true);
  assert.equal(isStepUnlocked(3, lp1), false);

  // Run Step 2 Worked Example A -> unlocks Step 3 (Scenario B only, C still locked)
  lp1.exampleRun = true;
  assert.equal(isStepUnlocked(3, lp1), true);
  assert.equal(isScenarioCUnlocked(lp1), false);
  assert.equal(isStepUnlocked(4, lp1), false);

  // Pass Scenario B -> unlocks Scenario C, Step 4 still locked
  lp1.scenarioBPassed = true;
  assert.equal(isScenarioCUnlocked(lp1), true);
  assert.equal(isStepUnlocked(4, lp1), false);

  // Pass Scenario C -> unlocks Step 4
  lp1.scenarioCPassed = true;
  assert.equal(isStepUnlocked(4, lp1), true);
  assert.equal(isLessonComplete(l1, lp1), false);

  // Complete Scenario D + Free Evidence + all 3 Interviews -> masters Lesson 1 & unlocks Lesson 2
  lp1.scenarioDPassed = true;
  lp1.evidenceFreePassed = true;
  assert.equal(isLessonComplete(l1, lp1), false, "Must require all 3 interview defenses");
  lp1.practicedIds = l1.interviewQuestions.map((q) => q.id);
  assert.equal(isLessonComplete(l1, lp1), true);
  assert.equal(countMasteredLessons(rlE2ELessons, progress), 1);
  assert.equal(isLessonUnlocked(2, rlE2ELessons, progress), true);
  assert.equal(isLessonUnlocked(3, rlE2ELessons, progress), false);
});

test("30 Staff Interview Defense questions (3 roles/lesson) and Capstone Mock Mode pull 1 unpracticed question per lesson", () => {
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();

  for (const lesson of rlE2ELessons) {
    assert.equal(lesson.interviewQuestions.length, 3);
    assert.deepEqual(
      lesson.interviewQuestions.map((q) => q.role),
      [...STAFF_ROLES],
      `L${lesson.number} must have all 3 staff roles`,
    );
    for (const q of lesson.interviewQuestions) {
      assert.ok(!seenIds.has(q.id), `Duplicate ID ${q.id}`);
      assert.ok(!seenPrompts.has(q.question), `Duplicate question ${q.question}`);
      seenIds.add(q.id);
      seenPrompts.add(q.question);
      assert.ok(q.rubricBullets.length >= 3 && q.rubricBullets.length <= 4, q.id);
    }
  }
  assert.equal(seenIds.size, 30);

  const progress = defaultTrackProgress(rlE2ELessons);
  assert.deepEqual(countPracticedInterviews(rlE2ELessons, progress), {
    practiced: 0,
    total: 30,
  });

  // Mark 2 questions practiced in Lesson 1 -> Capstone Mock MUST pick the 3rd unpracticed one
  const l1 = rlE2ELessons[0];
  progress.lessons[l1.id].practicedIds = [
    l1.interviewQuestions[0].id,
    l1.interviewQuestions[1].id,
  ];
  const mock = pickCapstoneMockQuestions(rlE2ELessons, progress, () => 0);
  assert.equal(mock.length, 10);
  assert.equal(mock[0].id, l1.interviewQuestions[2].id);
  assert.deepEqual(
    mock.map((q) => q.lessonNumber),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
});

test("scoped mentor for rl-e2e includes only Lessons 1..N and blocks invalid lesson numbers", () => {
  const req = parseMentorRequest({
    target: { kind: "rl-e2e", lessonNumber: 2 },
    question: "Why do we grade out of container?",
    history: [],
  });
  assert.ok(req);
  const serialized = JSON.stringify(req);
  assert.match(serialized, /Resettable Sandbox/);
  assert.doesNotMatch(serialized, /GRPO|loss_mask|Cohen's Kappa|Two-Loop Fork/i);

  assert.equal(
    parseMentorRequest({
      target: { kind: "rl-e2e", lessonNumber: 11 },
      question: "Invalid",
      history: [],
    }),
    null,
  );
});

test("paid evidence grader integrates with rl-e2e lessons via src/lib/providers.ts and rejects incomplete free checks", async (t) => {
  const originalFetch = global.fetch;
  const originalEnv = process.env;
  process.env = {
    NODE_ENV: "test",
    LLM_PROVIDER: "anthropic",
    ANTHROPIC_API_KEY: "fixture",
    ANTHROPIC_MODELS: "claude-fixture",
  };
  t.after(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });

  const l1 = rlE2ELessons[0];
  const badEvidence = JSON.stringify(["too short", ""]);
  await assert.rejects(
    () => gradeEvidence(l1.id, badEvidence, "anthropic/claude-fixture"),
    /Finish the free checks/,
  );

  let seenSystem = "";
  global.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    seenSystem = body.system[0].text;
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            part1: { passed: true, reason: "Clear public/private separation and extra=forbid." },
            part2: { passed: true, reason: "Family-level quarantine verified." },
          }),
        },
      ],
    });
  };

  const validEvidence = JSON.stringify(
    l1.scenarioD.evidenceFields.map((f) => f.workedExample),
  );
  const graded = await gradeEvidence(l1.id, validEvidence, "anthropic/claude-fixture");
  assert.equal(graded.passed, true);
  assert.equal(graded.items?.length, 2);
  assert.match(seenSystem, /Lesson 1/);
});

test("sanitizeTrackProgress restores valid progress and drops corrupted values", () => {
  const restored = sanitizeTrackProgress(
    {
      activeLesson: 999,
      lessons: {
        "rl-e2e-01": {
          widgetPassed: true,
          exampleRun: true,
          practicedIds: ["rl-e2e-q01", "fake-id"],
          interviewDrafts: { "rl-e2e-q01": "My concrete answer", bad: "ignore" },
        },
      },
    },
    rlE2ELessons,
  );
  assert.equal(restored.activeLesson, 1);
  assert.equal(restored.lessons["rl-e2e-01"].widgetPassed, true);
  assert.deepEqual(restored.lessons["rl-e2e-01"].practicedIds, ["rl-e2e-q01"]);
  assert.deepEqual(restored.lessons["rl-e2e-01"].interviewDrafts, {
    "rl-e2e-q01": "My concrete answer",
  });
});
