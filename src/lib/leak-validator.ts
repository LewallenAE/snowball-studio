import type { Chunk } from "../content/types";
export function lex(source: string): string[] {
  return (
    source.match(
      /"(?:\\.|[^"\\])*"|'[^']*'|[a-zA-Z_]\w*|\d+|:=|==|!=|<=|>=|\+=|-=|\+\+|--|=>|&&|\|\||\S/g,
    ) ?? []
  );
}
export function leaks(code: string, scope: Chunk[], names: string[] = []) {
  const allowed = new Set(scope.flatMap((c) => c.allowed));
  const tokens = lex(code);
  const reserved =
    /^(go|func|defer|return|if|else|import|from|async|await|asyncio|heapq|class|for|while|select|case|range|var|const|type|map|chan|switch|break|continue|yield|lambda|def|try|except|with|pass|raise|in|new|let|package)$/;
  return tokens.filter((t, i) => {
    if (tokens[i - 1] === ".")
      return !scope.some(
        (c) =>
          c.syntax.includes(tokens[i - 2] + "." + t) ||
          (names.includes(tokens[i - 2]) && c.syntax.includes("." + t)),
      );
    if (/^["']/.test(t))
      return (
        ![...allowed].some((s) => s[0] === t[0]) ||
        (/\b(SELECT|DELETE|INSERT|UPDATE|DROP)\b/i.test(t) && !allowed.has(t))
      );
    if (allowed.has(t)) return false;
    if (/^\d+$/.test(t)) return ![...allowed].some((s) => /^\d+$/.test(s));
    return !(
      names.includes(t) &&
      /^[a-zA-Z_]\w*$/.test(t) &&
      !reserved.test(t) &&
      (tokens[i + 1] !== "." ||
        scope.some((c) => c.syntax.includes("." + tokens[i + 2]))) &&
      tokens[i + 1] !== "("
    );
  });
}
export type Ticket = {
  ticket_prompt: string;
  concepts_tested: string[];
  reference_solution: string;
};
function violations(scope: Chunk[], names: string[], r: Ticket) {
  if (
    typeof r?.ticket_prompt !== "string" ||
    typeof r.reference_solution !== "string" ||
    !Array.isArray(r.concepts_tested)
  )
    return ["Malformed ticket"];
  const errors = leaks(r.reference_solution, scope, names);
  if (
    Object.keys(r).some(
      (k) =>
        !["reference_solution", "ticket_prompt", "concepts_tested"].includes(k),
    )
  )
    errors.push("Unexpected ticket field");
  const solution = new Set(lex(r.reference_solution));
  for (const c of scope) {
    const distinct = c.allowed.filter(
      (t) => !scope.some((other) => other !== c && other.allowed.includes(t)),
    );
    const markers = distinct.filter(
      (t) =>
        /^(?:===?|:=|!=|<-|defer|import|func|for|while|if|return|go|class|def|await|try|except|finally|select|case|chan|map|var|type|struct|interface|range|SELECT|FROM|JOIN|LEFT|WHERE|LIMIT|UPDATE|INSERT|CREATE|DELETE|ORDER|RETURNING|ROLLBACK|COMMIT)$/.test(
          t,
        ) || c.syntax.includes("." + t + "("),
    );
    const missing = markers.filter((t) => !solution.has(t));
    if (missing.length)
      errors.push("Missing " + c.name + " syntax: " + missing.join(", "));
  }
  if (
    !r.reference_solution.trim() ||
    !r.ticket_prompt.trim() ||
    r.concepts_tested.length !== scope.length ||
    scope.some(
      (c) =>
        !r.concepts_tested.includes(c.name) ||
        !r.ticket_prompt.includes(c.name),
    )
  )
    errors.push("Use every selected concept by name");
  const prose = [...scope]
    .sort((a, b) => b.name.length - a.name.length)
    .reduce((p, c) => p.replaceAll(c.name, ""), r.ticket_prompt);
  // Bash paths are task data. Keep the command, options and expansion
  // syntax forbidden even when the ticket must name the exact directories.
  const paths = new Set(
    scope
      .filter((c) => c.id === "dirs" || c.id === "tree")
      .flatMap((c) =>
        lex(c.syntax.slice(c.syntax.indexOf("internal/"))).filter((t) =>
          /^\w+$/.test(t),
        ),
      ),
  );
  if (
    (paths.size > 0 && /(?:^|\s)-p\b|internal\//.test(prose)) ||
    /[{}()\[\]`=]|\w\.\w|<-|\b(?:defer|func|fmt|import|asyncio|heapq|pgxpool|Errorf)\b/.test(
      prose,
    ) ||
    scope.some((c) =>
      c.allowed.some(
        (t) =>
          /^[A-Za-z_]\w*$/.test(t) &&
          !paths.has(t) &&
          !names.includes(t) &&
          lex(prose).includes(t),
      ),
    )
  )
    errors.push("Remove syntax from ticket");
  return errors;
}
type Producer = (errors: string[]) => Promise<Ticket>;
export function validateGeneration(
  scope: Chunk[],
  names: string[],
  ticket: Ticket,
): string[];
export function validateGeneration(
  scope: Chunk[],
  names: string[],
  generate: Producer,
): Promise<Ticket>;
export function validateGeneration(
  scope: Chunk[],
  names: string[],
  input: Ticket | Producer,
) {
  if (typeof input !== "function") return violations(scope, names, input);
  return retryTicket(scope, names, input);
}
async function retryTicket(
  scope: Chunk[],
  names: string[],
  generate: Producer,
) {
  let errors: string[] = [];
  for (let i = 0; i < 3; i++) {
    const ticket = await generate(errors);
    errors = violations(scope, names, ticket);
    if (!errors.length) return ticket;
  }
  throw Error("No valid ticket after three attempts: " + errors.join(", "));
}
export function grade(answer: string, expected: string) {
  const a = lex(answer),
    b = lex(expected);
  const i = b.findIndex((s, j) => s !== a[j]);
  if (i >= 0 || a.length !== b.length)
    return {
      passed: false,
      hint: "Check token " + (i < 0 ? b.length + 1 : i + 1),
    };
  const normalize = (s: string) =>
    s
      .trim()
      .split("\n")
      .map((l) => l.match(/^\s*/)?.[0] + lex(l).join(" "))
      .join("\n");
  return normalize(answer) === normalize(expected)
    ? { passed: true }
    : { passed: false, hint: "Check line breaks and indentation" };
}
