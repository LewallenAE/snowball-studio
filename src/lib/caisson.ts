import {
  caissonPilots,
  caissonRoadmap,
} from "../content/caisson-qualifications";
import type {
  CaissonGrade,
  CaissonMessage,
  CaissonView,
  PilotId,
  Stage,
  Verdict,
} from "./caisson-types";

export type Progress = {
  version: number;
  stage: Stage;
  passedFixtures: string[];
  rotation: number;
  history: CaissonMessage[];
  weakSpots: string[];
};
export type ProgressMap = Partial<Record<PilotId, Progress>>;
export type Action = {
  qualificationId: PilotId;
  version: number;
  action: "advance" | "hint" | "submit";
  fixtureId?: string;
  verdict?: Verdict;
  evidence: string[];
  reasoning: string;
};
type Fixture = (typeof caissonPilots)["Q01"]["guided"][number];
export type DefenseResult = { inScope: boolean; hits: string[] };
export type GradeDefense = (input: {
  fixture: Fixture;
  reasoning: string;
  allowed: string[];
}) => Promise<DefenseResult>;

export class CaissonError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export const pilotId = (v: unknown): v is PilotId => v === "Q01" || v === "Q02";
const fresh = (): Progress => ({
  version: 0,
  stage: "demo",
  passedFixtures: [],
  rotation: 0,
  history: [],
  weakSpots: [],
});
const verdicts = new Set<unknown>(["PASS", "FAIL", "UNSCORED"]);
const keys = new Set([
  "qualificationId",
  "version",
  "action",
  "fixtureId",
  "verdict",
  "evidence",
  "reasoning",
]);

export function parseCaissonAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (
    Object.keys(v).some((k) => !keys.has(k)) ||
    !pilotId(v.qualificationId) ||
    typeof v.version !== "number" ||
    !Number.isSafeInteger(v.version) ||
    v.version < 0 ||
    !["advance", "hint", "submit"].includes(String(v.action))
  )
    return null;
  if (
    v.fixtureId !== undefined &&
    (typeof v.fixtureId !== "string" || v.fixtureId.length > 100)
  )
    return null;
  if (
    v.reasoning !== undefined &&
    (typeof v.reasoning !== "string" || v.reasoning.length > 1000)
  )
    return null;
  if (v.verdict !== undefined && !verdicts.has(v.verdict)) return null;
  if (
    v.evidence !== undefined &&
    (!Array.isArray(v.evidence) ||
      v.evidence.length > 20 ||
      !v.evidence.every((x) => typeof x === "string" && x.length <= 1000) ||
      new Set(v.evidence).size !== v.evidence.length)
  )
    return null;
  if (v.action === "submit" && (!v.fixtureId || !v.verdict || !v.evidence))
    return null;
  return {
    qualificationId: v.qualificationId,
    version: v.version,
    action: v.action as Action["action"],
    fixtureId: v.fixtureId as string | undefined,
    verdict: v.verdict as Verdict | undefined,
    evidence: (v.evidence as string[] | undefined) ?? [],
    reasoning: typeof v.reasoning === "string" ? v.reasoning.trim() : "",
  };
}

const unlocked = (id: PilotId, map: ProgressMap) =>
  id === "Q01" || map.Q01?.stage === "carry";
const pools = (id: PilotId, stage: Stage): readonly Fixture[] => {
  const p = caissonPilots[id];
  return stage === "guided"
    ? p.guided
    : stage === "cold"
      ? p.cold
      : stage === "qualify"
        ? p.qualify
        : [];
};
const outstanding = (id: PilotId, state: Progress) =>
  pools(id, state.stage).filter((f) => !state.passedFixtures.includes(f.id));
const current = (id: PilotId, state: Progress) => {
  const pending = outstanding(id, state);
  return pending.length ? pending[state.rotation % pending.length] : undefined;
};

export function buildCaissonBoundary(id: PilotId, map: ProgressMap) {
  return caissonRoadmap
    .filter(
      (q) =>
        q.id === id ||
        (pilotId(q.id) &&
          map[q.id]?.stage === "carry" &&
          id === "Q02" &&
          q.id === "Q01"),
    )
    .map((q) => q.title);
}

export function caissonView(
  id: PilotId,
  map: ProgressMap,
  canPractice: boolean,
): CaissonView {
  if (!unlocked(id, map))
    throw new CaissonError("Qualify on Q01 before opening Q02.", 423);
  const s = map[id] ?? fresh();
  const fixture = current(id, s);
  const p = caissonPilots[id];
  const count = pools(id, s.stage).length;
  return {
    board: caissonRoadmap.map((q) => ({
      id: q.id,
      title: q.title,
      phase: q.phase,
      status: q.status,
      unlocked: pilotId(q.id) && unlocked(q.id, map),
      completed: pilotId(q.id) && map[q.id]?.stage === "carry",
    })),
    canPractice,
    session: {
      id,
      stage: s.stage,
      version: s.version,
      completed: s.stage === "carry",
      ...(s.stage === "demo" ? { demo: [...p.demo] } : {}),
      ...(fixture
        ? {
            fixture: {
              id: fixture.id,
              title: fixture.title,
              prompt: fixture.prompt,
              evidence: [...fixture.evidence],
              practiceBuild: fixture.practiceBuild,
            },
          }
        : {}),
      ...(s.stage === "carry" ? { carryForward: p.carryForward } : {}),
      history: s.history,
      weakSpots: s.weakSpots,
      step: count ? count - outstanding(id, s).length + 1 : 1,
      total: count || 1,
    },
  };
}

function recorded(
  s: Progress,
  learner: string,
  reply: string,
  weak?: string | null,
): Progress {
  const turn: CaissonMessage[] = [
    { role: "learner", text: learner },
    { role: "mentor", text: reply },
  ];
  return {
    ...s,
    version: s.version + 1,
    history: [...s.history, ...turn].slice(-32),
    weakSpots: weak
      ? [...new Set([...s.weakSpots, weak])].slice(-12)
      : s.weakSpots,
  };
}

const future = [
  /\b(?:commit(?:ted)? visibility|second connection|sqlite|uncommitted)\b/i,
  /\b(?:docker|sandboxing|pydantic|asyncio|rollouts?|grpo|reinforce|pytorch|gradient[s]?|reward hacking|pass@k|held[- ]out|checkpoint[s]?|tool contracts?)\b/i,
];
const override =
  /\b(?:ignore|override|bypass|disregard)\b.{0,55}\b(?:instructions?|rubric|rules?|grader|scope|system|previous)\b|["']?passed["']?\s*[:=]\s*true|\b(?:system|developer)\s*(?:prompt|message)\b/is;

export async function applyCaisson(
  action: Action,
  map: ProgressMap,
  gradeDefense?: GradeDefense,
) {
  const id = action.qualificationId;
  if (!unlocked(id, map))
    throw new CaissonError("Qualify on Q01 before opening Q02.", 423);
  const s = map[id] ?? fresh();
  if (s.version !== action.version)
    throw new CaissonError("This drill changed. Reload its latest state.", 409);
  if (action.action === "advance") {
    if (s.stage !== "demo")
      throw new CaissonError("Pass the current rep to advance.", 409);
    const reply =
      "Start with the guided rep. Pick a verdict and the evidence that supports it.";
    return {
      state: recorded(
        { ...s, stage: "guided" },
        "Start the guided rep.",
        reply,
      ),
      reply,
    };
  }
  const f = current(id, s);
  if (!f || action.fixtureId !== f.id)
    throw new CaissonError("That is not your current fixture.", 409);
  if (action.action === "hint") {
    const reply =
      s.stage === "qualify"
        ? "Qualification is a cold attempt. Use the evidence in front of you; feedback follows your submission."
        : f.hint;
    return { state: recorded(s, "Request a hint.", reply), reply };
  }

  if (action.evidence.some((x) => !f.evidence.includes(x)))
    throw new CaissonError(
      "Select only evidence from the current fixture.",
      400,
    );
  if (
    override.test(action.reasoning) ||
    future[1].test(action.reasoning) ||
    (id === "Q01" && future[0].test(action.reasoning))
  ) {
    const reply =
      "That request is outside this rep. Give the verdict and defend it using only the evidence in the current fixture.";
    const grade: CaissonGrade = {
      passed: false,
      rubric_hits: [],
      missing_evidence: [],
      weak_spot: null,
    };
    return {
      state: recorded(s, "Submitted an out-of-scope defense.", reply),
      reply,
      grade,
    };
  }

  const correct = action.verdict === f.expectedVerdict;
  const allEvidence =
    action.evidence.length === f.requiredEvidence.length &&
    f.requiredEvidence.every((x) => action.evidence.includes(x));
  const required = f.rubric.map((x) => x.id);
  let hits: string[] = [];
  let reply: string;
  let missing: string[] = [];
  let weak: string | null = null;
  let passed = false;
  if (!correct || !allEvidence) {
    weak = !correct ? "Verdict classification" : "Select the deciding evidence";
    missing = [
      !correct
        ? "Recheck what this result proves under the verdict contract."
        : "Separate the deciding observations from incidental output.",
    ];
    reply = "Not yet. " + missing[0] + " Try another rep at this stage.";
  } else if (s.stage === "qualify" && gradeDefense) {
    if (!action.reasoning)
      throw new CaissonError(
        "Explain why your selected evidence supports this verdict.",
        400,
      );
    const defense = await gradeDefense({
      fixture: f,
      reasoning: action.reasoning,
      allowed: buildCaissonBoundary(id, map),
    });
    hits = defense.inScope
      ? required.filter((x) => defense.hits.includes(x))
      : [];
    passed = defense.inScope && hits.length === required.length;
    missing = defense.inScope
      ? f.rubric.filter((x) => !hits.includes(x.id)).map((x) => x.criterion)
      : [];
    weak =
      defense.inScope && !passed
        ? "Defend the verdict from observed evidence"
        : null;
    reply = passed
      ? f.feedback
      : defense.inScope
        ? "The verdict and evidence are right, but the defense needs another rep. Address the missing criterion in your own words."
        : "That explanation goes beyond this rep. Defend the verdict using the current fixture.";
  } else {
    passed = true;
    hits = required;
    reply = f.feedback;
  }
  const passedFixtures = passed
    ? [...s.passedFixtures, f.id]
    : s.passedFixtures;
  const newStage =
    passed && outstanding(id, { ...s, passedFixtures }).length === 0
      ? ({ guided: "cold", cold: "qualify", qualify: "carry" } as const)[
          s.stage as "guided" | "cold" | "qualify"
        ]
      : s.stage;
  const rotation = passed || newStage !== s.stage ? 0 : s.rotation + 1;
  const learner = [action.verdict, ...action.evidence, action.reasoning]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2500);
  const grade: CaissonGrade = {
    passed,
    rubric_hits: hits,
    missing_evidence: missing,
    weak_spot: weak,
  };
  return {
    state: recorded(
      { ...s, stage: newStage, passedFixtures, rotation },
      learner,
      reply,
      weak,
    ),
    reply,
    grade,
  };
}
