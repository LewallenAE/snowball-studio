export const microLoopHash = "#rl-interview-train";
export const moveId = "task-required-count.v1";
export const answerLimit = 180;

export const demo = {
  line: "expected_rows: int",
  file: "task_contract.py",
  code: `from pydantic import BaseModel

class Task(BaseModel):
    expected_rows: int

assert Task(expected_rows=2).expected_rows == 2`,
  command:
    "uv run --python 3.12 --with 'pydantic>=2,<3' python task_contract.py",
};

const reps = [
  {
    label: "Returns import",
    detail:
      "Declare the required integer field for the expected number of accepted IDs.",
    field: "expected_accepted_ids",
  },
  {
    label: "Shipment import",
    detail:
      "Declare the required integer field for the expected number of packages.",
    field: "expected_packages",
  },
  {
    label: "Ledger reconciliation",
    detail:
      "Declare the required integer field for the expected number of matched entries.",
    field: "expected_matches",
  },
] as const;

export type Stage =
  "explain" | "demonstrate" | "imitate" | "practice" | "complete";

export type MicroState = {
  stage: Stage;
  practiceIndex: 0 | 1;
  draft: string;
  checked: string | null;
};

export const start: MicroState = {
  stage: "explain",
  practiceIndex: 0,
  draft: "",
  checked: null,
};

export function currentRep(state: MicroState) {
  if (state.stage === "imitate") return reps[0];
  if (state.stage === "practice") return reps[state.practiceIndex + 1];
  return null;
}

export function readMicroState(value: string): MicroState {
  try {
    const candidate = JSON.parse(value);
    if (
      !candidate ||
      !["explain", "demonstrate", "imitate", "practice", "complete"].includes(
        candidate.stage,
      ) ||
      (candidate.practiceIndex !== 0 && candidate.practiceIndex !== 1) ||
      (candidate.stage !== "practice" &&
        candidate.stage !== "complete" &&
        candidate.practiceIndex !== 0) ||
      typeof candidate.draft !== "string" ||
      candidate.draft.length > answerLimit ||
      (candidate.checked !== null &&
        (candidate.checked !== candidate.draft || !candidate.draft.trim()))
    )
      return start;
    return {
      stage: candidate.stage,
      practiceIndex: candidate.practiceIndex,
      draft: candidate.draft,
      checked: candidate.checked,
    };
  } catch {
    return start;
  }
}

export function checkDeclaration(input: string, field: string) {
  const lines = input.trim().split(/\r?\n/);
  if (lines.length !== 1)
    return {
      passed: false,
      feedback:
        "Use one declaration line. The class and imports are already supplied.",
    };
  if (!lines[0])
    return { passed: false, feedback: "Type the declaration before checking." };

  const statement = lines[0].split("#", 1)[0].trim();
  const assignment =
    /^([a-zA-Z_][a-zA-Z_0-9]*)\s*:\s*([^=]+?)(?:\s*=.*)?$/.exec(statement);
  if (!assignment)
    return {
      passed: false,
      feedback:
        "This needs a field name and a type annotation, not an assignment or a function call.",
    };
  if (assignment[1] !== field)
    return {
      passed: false,
      feedback: `Your field name doesn't match this task. Use ${field}.`,
    };
  if (assignment[2].trim() !== "int")
    return {
      passed: false,
      feedback:
        "The annotation must require an integer, not a string or an optional value.",
    };
  if (statement.includes("="))
    return {
      passed: false,
      feedback: "Remove the default. The task author must supply this count.",
    };

  return {
    passed: true,
    feedback: "Correct. This declares a required integer with no default.",
  };
}

export function advanceMicro(state: MicroState): MicroState {
  const empty = { draft: "", checked: null };
  if (state.stage === "explain") return { ...start, stage: "demonstrate" };
  if (state.stage === "demonstrate") return { ...start, stage: "imitate" };
  const rep = currentRep(state);
  if (
    !rep ||
    state.checked === null ||
    state.checked !== state.draft ||
    !checkDeclaration(state.checked, rep.field).passed
  )
    return state;
  if (state.stage === "imitate")
    return { ...empty, stage: "practice", practiceIndex: 0 };
  if (state.practiceIndex === 0)
    return { ...empty, stage: "practice", practiceIndex: 1 };
  return { ...empty, stage: "complete", practiceIndex: 1 };
}
