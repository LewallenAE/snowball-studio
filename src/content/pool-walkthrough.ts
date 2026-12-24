import { lex } from "../lib/leak-validator";

const instructions = [
  "Declare db.OpenPool with a context and database URL, returning a pool pointer and an error.",
  "Create the pool with the caller’s context. A constructed pool is not proof that Postgres is reachable.",
  "Return early if creating the pool failed.",
  "Start a fresh three-second timeout specifically for the ping.",
  "Defer cancel so the timeout’s resources are released on every return.",
  "Ping Postgres; if the probe fails, close the pool and return the error.",
  "Return the healthy pool and a nil error, then close the function body.",
] as const;

export function poolWalkthrough(syntax: string) {
  const lines = syntax.split("\n");
  return instructions.map((instruction, index) => {
    const end = index === instructions.length - 1 ? lines.length : index + 1;
    return {
      instruction,
      code: lines.slice(index, end).join("\n"),
      expected: lines.slice(0, end).join("\n"),
    };
  });
}

// Match the lines and tokens in this typing rep, not the learner's indent style.
export function checkPoolStep(answer: string, expected: string) {
  const normalize = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => lex(line).join(" "))
      .filter(Boolean);
  const given = normalize(answer);
  const wanted = normalize(expected);
  if (given.length < wanted.length)
    return `Type all ${wanted.length} lines for this step, including the earlier ones.`;
  if (given.length > wanted.length)
    return `Use only the first ${wanted.length} lines for this step.`;
  const mismatch = wanted.findIndex((line, i) => given[i] !== line);
  return mismatch === -1 ? null : `Check line ${mismatch + 1} and try again.`;
}
