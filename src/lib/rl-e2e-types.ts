export type StaffRole =
  | "Founder / CTO"
  | "Eval / Research Lead"
  | "Tech Lead / Systems";

export const STAFF_ROLES: readonly StaffRole[] = [
  "Founder / CTO",
  "Eval / Research Lead",
  "Tech Lead / Systems",
] as const;

export interface DiagramNode {
  label: string;
  sublabel?: string;
  tone?: "default" | "accent" | "danger" | "muted";
}

export interface DiagramSpec {
  caption: string;
  nodes: readonly DiagramNode[];
  edges?: readonly string[];
  guardLabel: string;
}

export interface AnnotatedLine {
  code: string;
  note: string;
}

export interface CodeScenario {
  id: "A" | "B" | "C" | "D";
  label: string;
  title: string;
  prompt: string;
  starterCode: string;
  referenceCode: string;
  hint: string;
  checks: readonly string[];
  /** Optional Python setup prepended before user code (hidden or shown). */
  prelude?: string;
}

export interface EvidenceFieldDef {
  id: string;
  label: string;
  requirement: string;
  placeholder: string;
  workedExample: string;
  /** Required keyword groups: at least one regex in every group must match. */
  requiredGroups: readonly {
    description: string;
    patterns: readonly string[];
  }[];
  minLength: number;
}

export interface InterviewDefenseQuestion {
  id: string;
  lessonNumber: number;
  role: StaffRole;
  question: string;
  rubricBullets: readonly [string, string, string] | readonly [string, string, string, string];
}

export interface RlE2ELesson {
  id: string;
  number: number;
  shortTitle: string;
  title: string;
  /** Concise mental model + failure mode prevented (<= 150 words). */
  teachSummary: string;
  failureModePrevented: string;
  diagram: DiagramSpec;
  widgetTitle: string;
  widgetGoal: string;
  workedExampleA: {
    scenarioContext: string;
    code: string;
    annotations: readonly AnnotatedLine[];
    checks: readonly string[];
    prelude?: string;
  };
  scenarioB: CodeScenario;
  scenarioC: CodeScenario;
  scenarioD: CodeScenario & {
    evidenceFields: readonly EvidenceFieldDef[];
  };
  interviewQuestions: readonly [
    InterviewDefenseQuestion,
    InterviewDefenseQuestion,
    InterviewDefenseQuestion,
  ];
  /** Concepts introduced in this lesson (for zero-leakage auditing & mentor scoping). */
  introducedConcepts: readonly string[];
  /** Distinct future-lesson terms that MUST NOT appear in this lesson's learner-facing text. */
  forbiddenForwardTerms: readonly string[];
}

export interface LessonProgress {
  widgetPassed: boolean;
  exampleRun: boolean;
  scenarioBCode: string;
  scenarioBPassed: boolean;
  scenarioCCode: string;
  scenarioCPassed: boolean;
  scenarioDCode: string;
  scenarioDPassed: boolean;
  evidenceFields: string[];
  evidenceFreePassed: boolean;
  /** Per-question answer-first drafts keyed by question ID. */
  interviewDrafts: Record<string, string>;
  /** Question IDs marked practiced. */
  practicedIds: string[];
}

export interface RlE2EProgress {
  version: 1;
  activeLesson: number;
  lessons: Record<string, LessonProgress>;
}

export interface EvidenceCheckItem {
  fieldId: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface EvidenceCheckResult {
  passed: boolean;
  items: EvidenceCheckItem[];
}

export const ANSWER_FIRST_MIN_CHARS = 20;
export const CAPSTONE_MOCK_SECONDS = 20 * 60;
export const RL_E2E_HASH_RE = /^#rl-e2e(?:-(\d+))?$/;

export function defaultLessonProgress(lesson: RlE2ELesson): LessonProgress {
  return {
    widgetPassed: false,
    exampleRun: false,
    scenarioBCode: lesson.scenarioB.starterCode,
    scenarioBPassed: false,
    scenarioCCode: lesson.scenarioC.starterCode,
    scenarioCPassed: false,
    scenarioDCode: lesson.scenarioD.starterCode,
    scenarioDPassed: false,
    evidenceFields: lesson.scenarioD.evidenceFields.map(() => ""),
    evidenceFreePassed: false,
    interviewDrafts: {},
    practicedIds: [],
  };
}

export function defaultTrackProgress(
  lessons: readonly RlE2ELesson[],
): RlE2EProgress {
  const map: Record<string, LessonProgress> = {};
  for (const lesson of lessons) {
    map[lesson.id] = defaultLessonProgress(lesson);
  }
  return {
    version: 1,
    activeLesson: 1,
    lessons: map,
  };
}

export function sanitizeTrackProgress(
  raw: unknown,
  lessons: readonly RlE2ELesson[],
): RlE2EProgress {
  const base = defaultTrackProgress(lessons);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  const rawLessons =
    obj.lessons && typeof obj.lessons === "object"
      ? (obj.lessons as Record<string, unknown>)
      : {};

  for (const lesson of lessons) {
    const saved = rawLessons[lesson.id];
    if (!saved || typeof saved !== "object") continue;
    const s = saved as Record<string, unknown>;
    const def = base.lessons[lesson.id];
    const validQIds = new Set(lesson.interviewQuestions.map((q) => q.id));

    const evidenceFields =
      Array.isArray(s.evidenceFields) &&
      s.evidenceFields.length === def.evidenceFields.length &&
      s.evidenceFields.every((item) => typeof item === "string")
        ? (s.evidenceFields as string[])
        : def.evidenceFields;

    const interviewDrafts: Record<string, string> = {};
    if (s.interviewDrafts && typeof s.interviewDrafts === "object") {
      for (const [k, v] of Object.entries(
        s.interviewDrafts as Record<string, unknown>,
      )) {
        if (validQIds.has(k) && typeof v === "string") {
          interviewDrafts[k] = v.slice(0, 4000);
        }
      }
    }

    const practicedIds = Array.isArray(s.practicedIds)
      ? Array.from(
          new Set(
            s.practicedIds.filter(
              (id): id is string => typeof id === "string" && validQIds.has(id),
            ),
          ),
        )
      : [];

    base.lessons[lesson.id] = {
      widgetPassed: s.widgetPassed === true,
      exampleRun: s.exampleRun === true,
      scenarioBCode:
        typeof s.scenarioBCode === "string"
          ? s.scenarioBCode
          : def.scenarioBCode,
      scenarioBPassed: s.scenarioBPassed === true,
      scenarioCCode:
        typeof s.scenarioCCode === "string"
          ? s.scenarioCCode
          : def.scenarioCCode,
      scenarioCPassed: s.scenarioCPassed === true,
      scenarioDCode:
        typeof s.scenarioDCode === "string"
          ? s.scenarioDCode
          : def.scenarioDCode,
      scenarioDPassed: s.scenarioDPassed === true,
      evidenceFields,
      evidenceFreePassed: s.evidenceFreePassed === true,
      interviewDrafts,
      practicedIds,
    };
  }

  const candidateActive =
    typeof obj.activeLesson === "number" &&
    Number.isInteger(obj.activeLesson) &&
    obj.activeLesson >= 1 &&
    obj.activeLesson <= lessons.length
      ? obj.activeLesson
      : 1;
  base.activeLesson = candidateActive;
  return base;
}
