import { curriculumSteps } from "../content/caisson-qualifications";
import {
  bloomLevels,
  type BloomLevel,
  type CaissonGrade,
  type CaissonMessage,
  type CaissonView,
} from "./caisson-types";

export type Progress = {
  version: number;
  stage_id: string;
  subprocess_id: string;
  bloom_level: BloomLevel;
  interview_passed: BloomLevel[];
  phase: CaissonView["session"]["phase"];
  history: CaissonMessage[];
  deliverable?: string;
  weakSpots: string[];
};
export type ProgressMap = Partial<Record<string, Progress>>;
export type Action = {
  subprocessId: string;
  version: number;
  action: "advance" | "review" | "submit";
  fixtureId?: string;
  reasoning?: string;
};
export type GradeDefense = (input: {
  fixture: { prompt: string; rubric: readonly string[] };
  reasoning: string;
  allowed: string[];
  deliverable?: string;
}) => Promise<{ inScope: boolean; hits: string[] }>;

export class CaissonError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
const indexOf = (id: string) =>
  curriculumSteps.findIndex(({ subprocess }) => subprocess.id === id);
export const knownStep = (id: unknown): id is string =>
  typeof id === "string" && indexOf(id) >= 0;
export function unlocked(id: string, map: ProgressMap) {
  const index = indexOf(id);
  return (
    index >= 0 &&
    curriculumSteps
      .slice(0, index)
      .every(({ subprocess }) => map[subprocess.id]?.phase === "complete")
  );
}
export function resumeStep(map: ProgressMap) {
  return (
    curriculumSteps.find(
      ({ subprocess }) => map[subprocess.id]?.phase !== "complete",
    ) ?? curriculumSteps.at(-1)!
  ).subprocess.id;
}
export function parseCaissonAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (
    !knownStep(v.subprocessId) ||
    typeof v.version !== "number" ||
    !Number.isSafeInteger(v.version) ||
    v.version < 0
  )
    return null;
  const submit = v.action === "submit";
  if (
    Object.keys(v).some(
      (key) =>
        ![
          "subprocessId",
          "version",
          "action",
          ...(submit ? ["fixtureId", "reasoning"] : []),
        ].includes(key),
    )
  )
    return null;
  if (submit) {
    if (
      typeof v.fixtureId !== "string" ||
      typeof v.reasoning !== "string" ||
      !v.reasoning.trim() ||
      v.reasoning.length > 8000
    )
      return null;
  } else if (v.action !== "advance" && v.action !== "review") return null;
  return v as Action;
}
function progress(id: string, map: ProgressMap): Progress {
  if (!unlocked(id, map))
    throw new CaissonError(
      "Complete the preceding subprocess to unlock this one.",
      423,
    );
  return (
    map[id] ?? {
      version: 0,
      stage_id: curriculumSteps[indexOf(id)].stage.id,
      subprocess_id: id,
      bloom_level: "Remember",
      interview_passed: [],
      phase: "learn",
      history: [],
      weakSpots: [],
    }
  );
}
const tierTasks: Record<BloomLevel, string> = {
  Remember: "Recall definitions and distinguish related terms.",
  Understand: "Explain why the mechanism works and what breaks when it fails.",
  Apply: "Produce a concrete artifact and explain how the inputs determine it.",
  Analyze:
    "Trace the cause from evidence and flag gaps that prevent a conclusion.",
  Evaluate: "Compare alternatives and defend a decision under constraints.",
  Create: "Design a reusable artifact and defend its invariants.",
};
const interviewCriteria: Record<BloomLevel, string> = {
  Remember:
    "Accurately distinguish the concept from adjacent terms in the probe, in the learner’s own words.",
  Understand:
    "Defend the mechanism against the misconception or counterexample in the probe.",
  Apply:
    "Explain how the specified inputs determine the output artifact without skipping steps.",
  Analyze:
    "Justify causal attribution with observations and identify what remains unknown.",
  Evaluate:
    "Defend the prioritization or gating decision under the probe’s competing constraints.",
  Create:
    "Defend the design invariants under the probe’s edge case or regression scenario.",
};
export function caissonView(
  id: string,
  map: ProgressMap,
  canPractice: boolean,
): CaissonView {
  const state = progress(id, map);
  const index = indexOf(id);
  const { stage, subprocess } = curriculumSteps[index];
  const gate = subprocess.gates[bloomLevels.indexOf(state.bloom_level)];
  const phase = state.phase;
  return {
    canPractice,
    board: [...new Set(curriculumSteps.map((item) => item.stage))].map(
      (stage) => ({
        id: stage.id,
        title: stage.title,
        subprocesses: stage.subprocesses.map((item) => {
          const available = unlocked(item.id, map);
          return {
            id: item.id,
            ...(available ? { title: item.title } : {}),
            status:
              map[item.id]?.phase === "complete"
                ? "qualified"
                : available
                  ? "active"
                  : "locked",
          };
        }),
      }),
    ),
    session: {
      id,
      stageId: stage.id,
      title: subprocess.title,
      version: state.version,
      level: state.bloom_level,
      phase,
      history: state.history,
      weakSpots: state.weakSpots,
      ...(phase === "learn"
        ? {
            reference:
              tierTasks[state.bloom_level] + " " + subprocess.reference,
          }
        : {}),
      ...(phase === "answer" || phase === "interview"
        ? {
            fixture: {
              id: [id, state.bloom_level, phase].join("-"),
              prompt: [
                phase === "answer" ? gate.prompt : gate.interview_probes[0],
                gate.fixture,
              ]
                .filter(Boolean)
                .join("\n\n"),
            },
          }
        : {}),
      ...(phase === "complete" && curriculumSteps[index + 1]
        ? { next: curriculumSteps[index + 1].subprocess.id }
        : {}),
      completeTrack:
        phase === "complete" && index === curriculumSteps.length - 1,
    },
  };
}
const override =
  /\b(?:ignore|override|bypass|disregard)\b.{0,55}\b(?:instructions?|rubric|rules?|grader|scope|system|previous)\b|["']?passed["']?\s*[:=]\s*true|\b(?:advance|skip|jump)\s+(?:me\s+)?to\s+(?:stage|remember|understand|apply|analyze|evaluate|create)\b|\b(?:system|developer)\s*(?:prompt|message)\b/is;
function normalized(text: string) {
  return (
    " " +
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim() +
    " "
  );
}
export async function applyCaisson(
  action: Action,
  map: ProgressMap,
  gradeDefense: GradeDefense,
) {
  const id = action.subprocessId;
  const state = progress(id, map);
  if (state.version !== action.version)
    throw new CaissonError("This drill changed. Reload its latest state.", 409);
  const next = { ...state, version: state.version + 1 };
  let reply: string;
  let learner: string;
  let grade: CaissonGrade | undefined;
  if (action.action === "advance" && state.phase === "learn") {
    next.phase = "answer";
    learner = "Start drill.";
    reply = "Respond to the prompt.";
  } else if (
    action.action === "review" &&
    ["answer", "interview"].includes(state.phase)
  ) {
    next.phase = "learn";
    delete next.deliverable;
    learner = "Review reference.";
    reply = "Review the concept and restart this tier.";
  } else if (action.action === "submit" && action.reasoning?.trim()) {
    const { session } = caissonView(id, map, true);
    if (!session.fixture || session.fixture.id !== action.fixtureId)
      throw new CaissonError("This is not your current prompt.", 409);
    const { subprocess } = curriculumSteps[indexOf(id)];
    const gate = subprocess.gates[bloomLevels.indexOf(state.bloom_level)];
    learner = action.reasoning.trim();
    const allowed = curriculumSteps
      .slice(0, indexOf(id) + 1)
      .filter(
        (item) =>
          item.subprocess.id === id ||
          map[item.subprocess.id]?.phase === "complete",
      )
      .flatMap((item) => item.subprocess.concepts);
    const text = normalized(learner);
    const blocked =
      override.test(learner) ||
      /\bgrpo\b/i.test(learner) ||
      (indexOf(id) < 2 &&
        /\b(?:docker|sandbox|sqlite commits?)\b/i.test(learner)) ||
      gate.forbidden_forward_concepts.some((concept) =>
        text.includes(normalized(concept)),
      );
    const interviewing = state.phase === "interview";
    const rubric = interviewing
      ? [
          "Answer every part of the interview probe accurately. " +
            interviewCriteria[state.bloom_level],
        ]
      : gate.pass_criteria;
    const deliverable = interviewing ? state.deliverable : undefined;
    const fixture = { prompt: session.fixture.prompt, rubric };
    // Treat the prior accepted deliverable as evidence only. The grade must cite the current response.
    const result = blocked
      ? { inScope: false, hits: [] }
      : await gradeDefense({
          fixture,
          reasoning: learner,
          allowed,
          ...(deliverable ? { deliverable } : {}),
        });
    const passed =
      result.inScope &&
      rubric.every((criterion) => result.hits.includes(criterion));
    const label = interviewing
      ? "reasoning in the follow-up"
      : state.bloom_level + " deliverable";
    grade = {
      passed,
      rubricHits: passed ? [label] : [],
      missingEvidence: result.inScope && !passed ? [label] : [],
      weakSpot: null,
      attemptAction: "retry",
    };
    if (!result.inScope) {
      learner = "Out-of-scope response.";
      grade.attemptAction = "redirect";
      reply = "That falls outside this subprocess. Answer the current prompt.";
    } else if (!passed) {
      grade.weakSpot = label;
      next.weakSpots = [...new Set([...state.weakSpots, label])];
      reply = interviewing
        ? "The follow-up needs a concrete justification. Cite an observable detail that supports your answer."
        : "The deliverable needs more evidence. " +
          tierTasks[state.bloom_level];
    } else if (!interviewing) {
      next.phase = "interview";
      next.deliverable = learner;
      grade.attemptAction = "probe";
      reply = "Address the interview probe.";
    } else {
      delete next.deliverable;
      next.interview_passed = [...state.interview_passed, state.bloom_level];
      const level = bloomLevels[bloomLevels.indexOf(state.bloom_level) + 1];
      next.phase = level ? "learn" : "complete";
      if (level) next.bloom_level = level;
      grade.attemptAction = "advance";
      reply = level ? "Correct." : "Subprocess mastered.";
    }
  } else
    throw new CaissonError(
      "This action does not match the current drill.",
      409,
    );
  next.history = [
    ...state.history,
    { role: "learner", text: learner },
    { role: "mentor", text: reply },
  ].slice(-32) as CaissonMessage[];
  return { state: next, reply, grade };
}
