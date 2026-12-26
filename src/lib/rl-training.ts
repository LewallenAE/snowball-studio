import foundations from "../content/rl-training-foundations.json";
import runtime from "../content/rl-training-runtime.json";
import decisions from "../content/rl-training-decisions.json";
import type {
  Phase,
  Step,
  TrainingState,
  TrainingView,
} from "./rl-training-types";
import { CaissonError, type GradeDefense } from "./caisson";

export const trainingSteps = [
  ...foundations,
  ...runtime,
  ...decisions,
] as unknown as Step[];
export const initialTraining: TrainingState = {
  step: 1,
  move: 0,
  phase: "explain",
  rep: 0,
  variant: 0,
  version: 0,
  coldEvidence: null,
  status: "",
};
type TrainingAction = {
  action: "advance" | "submit";
  version: number;
  answer: string;
};
export function parseTraining(raw: unknown): TrainingAction | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (!Number.isSafeInteger(v.version) || (v.version as number) < 0)
    return null;
  if (v.action === "advance")
    return { action: "advance", version: v.version as number, answer: "" };
  if (
    v.action === "submit" &&
    typeof v.answer === "string" &&
    v.answer.trim() &&
    v.answer.length <= 8000
  ) {
    return {
      action: "submit",
      version: v.version as number,
      answer: v.answer.trim(),
    };
  }
  return null;
}
function current(state: TrainingState) {
  const step = trainingSteps[state.step - 1];
  if (!step || !step.moves[state.move])
    throw new CaissonError("Saved training state is invalid.", 500);
  return { step, move: step.moves[state.move] };
}
function currentCase(state: TrainingState, step: Step) {
  if (state.phase === "cold")
    return (state.variant ? step.coldRetry : step.cold) ?? step.cold;
  return (
    (state.variant
      ? step.defenseRetry?.[state.rep]
      : step.defense[state.rep]) ?? step.defense[state.rep]
  );
}
export function trainingView(
  state: TrainingState,
  signedIn: boolean,
  canReview: boolean,
): TrainingView {
  const { step, move } = current(state);
  let text: string;
  const showExample =
    state.phase === "demonstrate" ||
    state.phase === "imitate" ||
    state.phase === "practice";
  const demo = showExample
    ? { body: move.demo, language: move.language }
    : undefined;
  switch (state.phase) {
    case "explain":
      text = move.explain;
      break;
    case "demonstrate":
      text = move.explain;
      break;
    case "imitate":
      text = move.imitate.prompt;
      break;
    case "practice":
      text = move.practice[state.rep].prompt;
      break;
    case "cold":
      text = currentCase(state, step).prompt;
      break;
    case "defense":
      text = currentCase(state, step).prompt;
      break;
    case "complete":
      text = "You passed all 12 steps and the end-to-end defense.";
      break;
  }
  return {
    step: state.step,
    total: trainingSteps.length,
    move: state.move + 1,
    moves: step.moves.length,
    phase: state.phase,
    version: state.version,
    rep: state.rep,
    variant: state.variant,
    title: ["explain", "demonstrate", "imitate", "practice"].includes(
      state.phase,
    )
      ? move.title
      : step.title,
    status: state.status,
    text,
    ...(demo ? { demo } : {}),
    ...((state.phase === "imitate"
      ? move.imitate.kind
      : state.phase === "practice"
        ? move.practice[state.rep].kind
        : undefined) === "python-function"
      ? { answerKind: "python-function" as const }
      : {}),
    signedIn,
    canReview,
  };
}

// Normalize whitespace between tokens, not the contents of quoted data.
export function normalized(value: string): string {
  value = value.trim();
  if (/^(yes|no)$/i.test(value)) return value.toLowerCase();
  const matches = value.match(
    /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|--[a-z][a-z\d-]*|==|!=|<=|>=|:=|->|[\p{L}\p{N}_]+|[^\s]/gu,
  );
  return matches?.join("\u001f") ?? "";
}
// Canonicalize a short authored Python function without running submitted code.
export function normalizedFunction(source: string): string | null {
  const levels = [0];
  const tokens: string[] = [];
  for (const line of source.trim().split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const indent = line.match(/^ */)?.[0].length ?? 0;
    if (line[indent] === "\t") return null;
    const matched = line
      .trim()
      .match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#.*$/g);
    const comment = matched?.find((token) => token.startsWith("#"));
    const statement =
      comment === undefined
        ? line.trim()
        : line.trim().slice(0, -comment.length).trimEnd();
    const previous = levels.at(-1) ?? 0;
    if (indent > previous) {
      if (!tokens.at(-1)?.endsWith(":")) return null;
      levels.push(indent);
    } else {
      while (levels.length > 1 && indent < levels[levels.length - 1])
        levels.pop();
      if (indent !== levels.at(-1)) return null;
    }
    const parts = normalized(statement)
      .split("\u001f")
      .map((token) =>
        /^["']/.test(token) &&
        token[0] === token.at(-1) &&
        !token.includes("\\")
          ? JSON.stringify(token.slice(1, -1))
          : token,
      );
    tokens.push(`${levels.length - 1}:${parts.join("\u001f")}`);
  }
  return tokens.length >= 2 && tokens[0].startsWith("0:def\u001f")
    ? tokens.join("\n")
    : null;
}
export async function actTraining(
  state: TrainingState,
  input: TrainingAction,
  canReview: boolean,
  grade: GradeDefense,
) {
  if (input.version !== state.version)
    throw new CaissonError("This rep changed. Refresh the current stage.", 409);
  const { step, move } = current(state);
  const next = (phase: Phase, changes: Partial<TrainingState> = {}) => ({
    ...state,
    version: state.version + 1,
    status: "",
    variant: 0 as 0 | 1,
    phase,
    ...changes,
  });
  if (input.action === "advance") {
    if (state.phase === "explain")
      return { state: next("demonstrate"), passed: true };
    if (state.phase === "demonstrate")
      return { state: next("imitate"), passed: true };
    throw new CaissonError("This stage requires a correct rep.", 409);
  }
  if (state.phase === "imitate" || state.phase === "practice") {
    const rep =
      state.phase === "imitate" ? move.imitate : move.practice[state.rep];
    const normalize =
      rep.kind === "python-function" ? normalizedFunction : normalized;
    const expected = new Set(
      rep.answers.map(normalize).filter((value) => value !== null),
    );
    const attempt = normalize(input.answer);
    if (
      (rep.kind !== "python-function" && input.answer.includes("\n")) ||
      attempt === null ||
      !expected.has(attempt)
    ) {
      return {
        state: next(state.phase, { status: rep.feedback }),
        passed: false,
      };
    }
    if (state.phase === "imitate")
      return {
        state: next("practice", {
          rep: 0,
          status:
            "Correct. Keep the worked example beside you and try the next variation.",
        }),
        passed: true,
      };
    if (state.rep === 0)
      return {
        state: next("practice", {
          rep: 1,
          status: "Correct. One more fresh rep.",
        }),
        passed: true,
      };
    if (state.move + 1 < step.moves.length)
      return {
        state: next("explain", {
          move: state.move + 1,
          rep: 0,
          status: "Micro-skill complete. Carry it into this next move.",
        }),
        passed: true,
      };
    return {
      state: next("cold", {
        rep: 0,
        status: "Now combine the moves. Use your own code and evidence.",
      }),
      passed: true,
    };
  }
  if (state.phase !== "cold" && state.phase !== "defense")
    throw new CaissonError("This stage does not accept a submission.", 409);
  if (!canReview)
    throw new CaissonError(
      "Structured review is not enabled for this account or preview. Your answer is unchanged.",
      503,
    );

  const fixture = currentCase(state, step);
  const allowed = trainingSteps
    .slice(0, state.step)
    .flatMap((s) => [s.title, ...s.moves.map((m) => m.title)]);
  const reviewed = await grade({
    fixture,
    reasoning: input.answer,
    allowed,
    ...(state.coldEvidence ? { deliverable: state.coldEvidence } : {}),
  });
  const missingCount = fixture.rubric.filter(
    (criterion) => !reviewed.hits.includes(criterion),
  ).length;
  if (!reviewed.inScope || missingCount) {
    // Do not expose the rubric or a patch before a clean cold submission.
    const status = !reviewed.inScope
      ? "Stay within the stated task and submit your own evidence."
      : `[FAIL — RE-DRILL STEP ${state.step}] ${missingCount} required check${missingCount === 1 ? " is" : "s are"} missing. ${fixture.feedback ?? "Point to observable evidence for each requirement."}`;
    return {
      state: next(state.phase, {
        status,
        variant: state.variant === 0 ? 1 : 0,
      }),
      passed: false,
    };
  }
  if (state.phase === "cold")
    return {
      state: next("defense", {
        rep: 0,
        coldEvidence: input.answer,
        status: "Cold rep passed. Defend the first changed condition.",
      }),
      passed: true,
    };
  if (state.rep === 0)
    return {
      state: next("defense", { rep: 1, status: "First defense passed." }),
      passed: true,
    };
  const status = `[PASS — STEP ${state.step} AUTOMATIC]`;
  return {
    state:
      state.step === trainingSteps.length
        ? next("complete", { status, coldEvidence: null })
        : next("explain", {
            step: state.step + 1,
            move: 0,
            rep: 0,
            status,
            coldEvidence: null,
          }),
    passed: true,
  };
}

// Next may normalize the internal URL host to localhost. The incoming Host
// is the origin the browser actually addressed; do not trust forwarded hosts.
export function trainingSameOrigin(req: Request): boolean {
  const supplied = req.headers.get("origin");
  try {
    if (!supplied) return false;
    const origin = new URL(supplied);
    const host = req.headers.get("host") ?? new URL(req.url).host;
    return (
      origin.origin === supplied &&
      origin.host === host.toLowerCase() &&
      (origin.protocol === "https:" ||
        (origin.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)))
    );
  } catch {
    return false;
  }
}
