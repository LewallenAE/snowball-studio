import type { PythonResult } from "./python-runner";
import { runOfflinePythonChecks } from "./mini-python";
import type {
  CodeScenario,
  EvidenceCheckItem,
  EvidenceCheckResult,
  InterviewDefenseQuestion,
  LessonProgress,
  RlE2ELesson,
  RlE2EProgress,
} from "./rl-e2e-types";

export function runScenarioChecks(
  code: string,
  scenario: Pick<CodeScenario, "checks" | "prelude">,
): PythonResult {
  return runOfflinePythonChecks(code, scenario.checks, scenario.prelude ?? "");
}

export function allChecksPassed(
  result: PythonResult,
  expectedCount: number,
): boolean {
  return (
    !result.error &&
    result.cases.length === expectedCount &&
    result.cases.every((c) => c.passed)
  );
}

const PLACEHOLDER_RE = /^(?:n\/?a|todo|tbd|none|pass|\.{2,}|-+|test)$/i;

export function checkRlE2EEvidence(
  lesson: RlE2ELesson,
  answers: readonly string[],
): EvidenceCheckResult {
  const items: EvidenceCheckItem[] = lesson.scenarioD.evidenceFields.map(
    (field, i) => {
      const value = (answers[i] ?? "").trim();
      if (!value || PLACEHOLDER_RE.test(value)) {
        return {
          fieldId: field.id,
          label: field.label,
          passed: false,
          message: "Add a concrete answer grounded in this lesson.",
        };
      }
      if (value.length < field.minLength) {
        return {
          fieldId: field.id,
          label: field.label,
          passed: false,
          message: `Expand your reasoning to at least ${field.minLength} characters (currently ${value.length}).`,
        };
      }
      const missing: string[] = [];
      for (const group of field.requiredGroups) {
        const matched = group.patterns.some((pat) =>
          new RegExp(pat, "i").test(value),
        );
        if (!matched) missing.push(group.description);
      }
      if (missing.length > 0) {
        return {
          fieldId: field.id,
          label: field.label,
          passed: false,
          message: `Missing required element(s): ${missing.join("; ")}.`,
        };
      }
      return {
        fieldId: field.id,
        label: field.label,
        passed: true,
        message: "Deterministic evidence check passed.",
      };
    },
  );
  return {
    passed: items.every((item) => item.passed),
    items,
  };
}

/**
 * Strict 4-step sequential mastery loop:
 * Step 1: Teach + Interactive Widget (always unlocked inside an unlocked lesson)
 * Step 2: Worked Example A (unlocked once Step 1 widget passed)
 * Step 3: Guided Reps — Scenario B Repair -> unlocks Scenario C Adapt (unlocked once Step 2 run)
 * Step 4: Cold Mastery Scenario D + Evidence + 3 Interview Defense Qs (unlocked once Scenario B & C passed)
 */
export function isStepUnlocked(
  step: 1 | 2 | 3 | 4,
  progress: LessonProgress,
): boolean {
  if (step === 1) return true;
  if (step === 2) return progress.widgetPassed;
  if (step === 3) return progress.widgetPassed && progress.exampleRun;
  return (
    progress.widgetPassed &&
    progress.exampleRun &&
    progress.scenarioBPassed &&
    progress.scenarioCPassed
  );
}

export function isScenarioCUnlocked(progress: LessonProgress): boolean {
  return isStepUnlocked(3, progress) && progress.scenarioBPassed;
}

export function isLessonComplete(
  lesson: RlE2ELesson,
  progress: LessonProgress,
): boolean {
  const allInterviewsPracticed = lesson.interviewQuestions.every((q) =>
    progress.practicedIds.includes(q.id),
  );
  return (
    progress.widgetPassed &&
    progress.exampleRun &&
    progress.scenarioBPassed &&
    progress.scenarioCPassed &&
    progress.scenarioDPassed &&
    progress.evidenceFreePassed &&
    allInterviewsPracticed
  );
}

export function isLessonUnlocked(
  lessonNumber: number,
  lessons: readonly RlE2ELesson[],
  trackProgress: RlE2EProgress,
): boolean {
  if (lessonNumber <= 1) return true;
  const prev = lessons.find((l) => l.number === lessonNumber - 1);
  if (!prev) return false;
  const prevProgress = trackProgress.lessons[prev.id];
  return prevProgress ? isLessonComplete(prev, prevProgress) : false;
}

export function countMasteredLessons(
  lessons: readonly RlE2ELesson[],
  trackProgress: RlE2EProgress,
): number {
  return lessons.filter((lesson) => {
    const lp = trackProgress.lessons[lesson.id];
    return lp ? isLessonComplete(lesson, lp) : false;
  }).length;
}

export function countPracticedInterviews(
  lessons: readonly RlE2ELesson[],
  trackProgress: RlE2EProgress,
): { practiced: number; total: number } {
  let practiced = 0;
  let total = 0;
  for (const lesson of lessons) {
    total += lesson.interviewQuestions.length;
    const lp = trackProgress.lessons[lesson.id];
    if (!lp) continue;
    for (const q of lesson.interviewQuestions) {
      if (lp.practicedIds.includes(q.id)) practiced++;
    }
  }
  return { practiced, total };
}

/**
 * Capstone Mock Mode: picks 1 random unpracticed question from each of the 10 lessons
 * (falling back to a random question from that lesson if all 3 are already practiced).
 */
export function pickCapstoneMockQuestions(
  lessons: readonly RlE2ELesson[],
  trackProgress: RlE2EProgress,
  rng: () => number = Math.random,
): InterviewDefenseQuestion[] {
  return lessons.map((lesson) => {
    const practiced = new Set(trackProgress.lessons[lesson.id]?.practicedIds ?? []);
    const unpracticed = lesson.interviewQuestions.filter(
      (q) => !practiced.has(q.id),
    );
    const pool = unpracticed.length > 0 ? unpracticed : [...lesson.interviewQuestions];
    const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    return pool[index];
  });
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Verifies zero forward-concept leakage across a lesson's learner-facing content.
 * Returns any forbidden future-lesson terms detected in the lesson.
 */
export function validateNoForwardLeakage(lesson: RlE2ELesson): string[] {
  const corpus = [
    lesson.title,
    lesson.teachSummary,
    lesson.failureModePrevented,
    lesson.widgetTitle,
    lesson.widgetGoal,
    lesson.workedExampleA.scenarioContext,
    lesson.workedExampleA.code,
    ...lesson.workedExampleA.annotations.map((a) => `${a.code} ${a.note}`),
    lesson.scenarioB.title,
    lesson.scenarioB.prompt,
    lesson.scenarioB.hint,
    lesson.scenarioC.title,
    lesson.scenarioC.prompt,
    lesson.scenarioC.hint,
    lesson.scenarioD.title,
    lesson.scenarioD.prompt,
    lesson.scenarioD.hint,
    ...lesson.scenarioD.evidenceFields.flatMap((f) => [
      f.label,
      f.requirement,
      f.workedExample,
    ]),
    ...lesson.interviewQuestions.flatMap((q) => [q.question, ...q.rubricBullets]),
  ].join("\n");

  const leaked: string[] = [];
  for (const term of lesson.forbiddenForwardTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(corpus)) {
      leaked.push(term);
    }
  }
  return leaked;
}
