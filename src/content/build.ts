import type { Chunk, Unit } from "./legacy";
import { lex } from "../lib/leak-validator";
const signs: Record<string, string> = {
  ":=": "Declare and infer a local variable from its initial value",
  "=": "Bind or update the target on the left",
  ".": "Select a member from the value or package on the left",
  ",": "Separate consecutive items in order",
  "(": "Open a call, group or parameter list",
  ")": "Close the argument or parameter list",
  "[": "Open an index, list or type expression",
  "]": "Close the bracketed expression",
  "{": "Open a block or expression",
  "}": "Close the block or expression",
  ":": "Mark a boundary or introduce a type or block",
  "!=": "Test for inequality",
  "==": "Compare values for equality",
  "<": "Check that the left value is smaller",
  ">": "Close a tag or compare values",
  "-": "Subtract or introduce an option",
  "/": "Separate path components",
  "*": "Select every column",
  ";": "Terminate the statement",
  "+": "Add values",
  "+=": "Increase the target by the supplied amount",
  "-=": "Decrease the target by the supplied amount",
  "=>": "Introduce an arrow function body",
  _: "Discard an unused result",
};
// Each row specifies a worked example, then two independently named practice cases.
// @ marks the variable part shared by the prompt and solution.
export function lesson(
  id: string,
  name: string,
  deps: string,
  syntax: string,
  task: string,
  cases: string,
  interview: string,
  gloss: string,
): Chunk {
  const requires = deps.split(" ").filter(Boolean);
  const words = Object.fromEntries(gloss.split("|").map((x) => x.split("~")));
  const [demo, ...drills] = cases.split("|");
  function fill(s: string, values: string) {
    return s.replace(/@(\d)/g, (_, i) => values.split(",")[Number(i)]);
  }
  const code = fill(syntax, demo);
  const tokens = lex(code).map((token) => {
    const why =
      words[token] ??
      signs[token] ??
      (/^\d+$/.test(token)
        ? "Use this exact numeric value"
        : token.startsWith('"')
          ? "Supply this literal text including the contents between quotes"
          : undefined);
    if (!why) throw Error(id + " missing token " + token);
    return {
      token,
      kind: signs[token]
        ? "Symbol"
        : /^["0-9]/.test(token)
          ? "Literal"
          : "Name or keyword",
      why,
    };
  });
  const reps = drills.map((v) => ({
    prompt: name + " · " + fill(task, v),
    answer: fill(syntax, v),
  }));
  return {
    id,
    pattern: { cases: cases.split("|").map((v) => v.split(",")), task, syntax },
    name,
    requires,
    syntax: code,
    tokens,
    reps,
    interview,
    allowed: [...new Set(lex(code))],
  };
}
export function unit(
  title: string,
  chunks: Chunk[],
  incident: string,
  ...criteria: string[]
): Unit {
  return { title, chunks, boss: { incident, criteria } };
}
