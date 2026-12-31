type Value = null | string | number | boolean | Value[];
type Example = [Value, Value];

function literal(value: Value): string {
  if (value === null) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (Array.isArray(value)) return "[" + value.map(literal).join(", ") + "]";
  return JSON.stringify(value);
}

// Explicit answers keep the exercises independent of their example solutions.
export function rep(
  title: string,
  prompt: string,
  hint: string,
  body: string,
  ...examples: [Example, Example, Example, ...Example[]]
) {
  const checks = examples.map(
    ([x, y]) =>
      "assert solve(" +
      literal(x) +
      (typeof y === "boolean" ? ") is " : ") == ") +
      literal(y),
  );
  return {
    title,
    prompt,
    hint,
    checks,
    example:
      "solve(" + literal(examples[0][0]) + ") → " + literal(examples[0][1]),
    solution: "def solve(x):\n    " + body.replaceAll("\n", "\n    "),
  };
}
