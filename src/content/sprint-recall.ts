import { lex } from "../lib/leak-validator";
import { poolWalkthrough } from "./pool-walkthrough";
import { recall0103 } from "./sprint-recall-01-03";
import { recall0405 } from "./sprint-recall-04-05";
import { recall0607 } from "./sprint-recall-06-07";

export type RecallKind = "go" | "yaml" | "literal";
type RecallSpec = { kind: RecallKind; instructions: readonly string[] };
const specs: Record<string, RecallSpec> = {
  ...recall0103,
  ...recall0405,
  ...recall0607,
};

export const sprintRecallIds = ["riPool", ...Object.keys(specs)];

export function sprintRecall(id: string, syntax: string) {
  if (id === "riPool")
    return { kind: "go" as const, steps: poolWalkthrough(syntax) };
  const spec = specs[id];
  if (!spec) throw new Error(`No build-ticket walkthrough for ${id}`);
  const lines = syntax.split(/\r?\n/);
  const source = lines.flatMap((code, index) =>
    code.trim() ? [{ code, index }] : [],
  );
  if (source.length !== spec.instructions.length)
    throw new Error(`Walkthrough/source line count differs for ${id}`);
  return {
    kind: spec.kind,
    steps: source.map(({ code, index }, step) => ({
      instruction: spec.instructions[step],
      code,
      expected: lines.slice(0, index + 1).join("\n"),
    })),
  };
}

// Go tokens are stable across horizontal formatting. Keep literal examples
// literal, especially YAML nesting, shell quoting, and space-sensitive arguments.
export function checkRecallStep(
  answer: string,
  expected: string,
  kind: RecallKind,
) {
  const normalize = (text: string) =>
    text
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => (kind === "go" ? lex(line).join(" ") : line.trimEnd()));
  const given = normalize(answer);
  const wanted = normalize(expected);
  if (given.length < wanted.length)
    return `Type all ${wanted.length} lines for this step, including the earlier ones.`;
  if (given.length > wanted.length)
    return wanted.length === 1
      ? "Type just the first line for this step."
      : `Use only the first ${wanted.length} lines for this step.`;
  const mismatch = wanted.findIndex((line, i) => given[i] !== line);
  if (mismatch === -1) return null;
  if (kind === "yaml" && wanted[mismatch].trim() === given[mismatch].trim())
    return `Match the indentation on line ${mismatch + 1}; it changes what YAML nests under the key.`;
  return `Check line ${mismatch + 1} and try again.`;
}
