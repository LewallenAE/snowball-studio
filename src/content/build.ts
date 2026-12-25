import type { BossTicket, Chunk, Unit } from "./types";
import { lex } from "../lib/leak-validator";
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
  failureMode: string,
): Chunk {
  const requires = deps.split(" ").filter(Boolean);
  const [demo, ...drills] = cases.split("|");
  function fill(s: string, values: string) {
    return s.replace(/@(\d)(?!\d)/g, (_, i) => values.split(",")[Number(i)]);
  }
  const code = fill(syntax, demo);
  const tokens = gloss.split("|").map((entry) => {
    const [token, role, why] = entry.split("~");
    if (!/\w/.test(token) || !role || !why)
      throw Error("Incomplete construct in " + id);
    return { token, role, why };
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
    failureMode,
    allowed: [...new Set(lex(code))],
  };
}
export function unit(
  title: string,
  chunks: Chunk[],
  ticket: string | Pick<BossTicket, "incident" | "interviewFollowUp">,
  ...checks: (string | { criterion: string; lessons: string[] })[]
): Unit {
  const details = typeof ticket === "string" ? { incident: ticket } : ticket;
  const criteria = checks.map((check) =>
    typeof check === "string" ? check : check.criterion,
  );
  const criterionLessons = checks.map((check) =>
    typeof check === "string" ? [] : check.lessons,
  );
  return {
    title,
    chunks,
    boss: {
      ...details,
      criteria,
      ...(criterionLessons.some((ids) => ids.length)
        ? { criterionLessons }
        : {}),
    },
  };
}
