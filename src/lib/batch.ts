import type { Chunk } from "../content/types";
import { lex } from "./leak-validator";

export type PracticeDrill = {
  prompt: string;
  solution: string;
  model: string;
  fallback: boolean;
};

export const batchSize = 5;

// Root lessons have no earlier examples to combine. Vary the supplied data
// only, never the syntax. Package tree also gets dedicated Bash variations.
const variants: Record<string, string[][]> = {
  riTest: [
    ["BelowZero", "-1", "0"],
    ["AtZero", "0", "0"],
    ["BelowCap", "29", "58"],
    ["AtCap", "30", "60"],
    ["AboveCap", "45", "60"],
  ],
  local: [
    ["coins", "12"],
    ["gems", "18"],
    ["arrows", "40"],
    ["energy", "65"],
    ["tokens", "24"],
  ],
  table: [
    ["wallets", "balance"],
    ["quests", "level"],
    ["rewards", "quantity"],
    ["heroes", "rank_id"],
    ["sessions", "duration"],
  ],
  dirs: [
    "cache",
    "inventory",
    "rewards",
    "accounts",
    "metrics",
    "workers",
    "claims",
    "events",
    "config",
    "payments",
  ].map((n) => [n]),
  tree: [
    "rewards",
    "inventory",
    "players",
    "workers",
    "events",
    "claims",
    "metrics",
    "sessions",
    "cache",
    "quests",
  ].map((n) => [n]),
  requestGo: [
    ["ctx", "request"],
    ["scope", "req"],
    ["parent", "incoming"],
    ["base", "r"],
    ["childParent", "request"],
  ],
  list: [
    ["prices", "4", "19"],
    ["limits", "6", "18"],
    ["levels", "3", "9"],
    ["weights", "15", "20"],
    ["costs", "2", "11"],
  ],
  uv: ["scorer", "verifier", "sampler", "collector", "evaluator"].map((n) => [
    n,
  ]),
  sem: [
    ["permits", "5"],
    ["capacity", "3"],
    ["workers", "6"],
    ["admission", "10"],
    ["slots", "12"],
  ],
  tensor: [
    ["labels", "token_ids"],
    ["expected", "batch_ids"],
    ["copy_ids", "inputs"],
    ["targets", "prompt_ids"],
    ["training_ids", "tokens"],
  ],
};

function* practiceCases(chunk: Chunk, prerequisite?: Chunk) {
  const rows = variants[chunk.id];
  if (rows) {
    const offset = Math.floor(Math.random() * rows.length);
    for (let i = 0; i < rows.length; i++) {
      const values = rows[(i + offset) % rows.length];
      const fill = (s: string) =>
        s.replace(/@(\d)(?!\d)/g, (_, j) => values[Number(j)]);
      yield {
        prompt: chunk.name + " · " + fill(chunk.pattern.task),
        answer: fill(chunk.pattern.syntax),
      };
    }
  }
  yield* chunk.reps;
  if (prerequisite) {
    for (const current of chunk.reps)
      for (const prior of prerequisite.reps) {
        yield {
          prompt:
            "Write two independent snippets in order, separated by a blank line.\n1. " +
            prior.prompt +
            "\n2. " +
            current.prompt,
          answer: prior.answer + "\n\n" + current.answer,
        };
      }
  }
}

// Only validated model outputs reach this point. Locally authored backfill
// cannot include values or instructions from rejected model answers.
export function completeBatch(
  valid: PracticeDrill[],
  scope: Chunk[],
): PracticeDrill[] {
  if (valid.length === batchSize) return valid;
  const batch = [...valid];
  const key = (s: string) => lex(s).join(" ");
  const solutions = new Set(valid.map((d) => key(d.solution)));
  const prompts = new Set(valid.map((d) => d.prompt.trim().toLowerCase()));
  const [chunk, ...ancestors] = scope;
  const prior =
    ancestors.find((c) => chunk.requires.includes(c.id)) ?? ancestors[0];
  for (const rep of practiceCases(chunk, prior)) {
    const prompt = rep.prompt.trim().toLowerCase(),
      solution = key(rep.answer);
    if (prompts.has(prompt) || solutions.has(solution)) continue;
    batch.push({
      prompt: rep.prompt,
      solution: rep.answer,
      model: "curriculum",
      fallback: true,
    });
    prompts.add(prompt);
    solutions.add(solution);
    if (batch.length === batchSize) return batch;
  }
  throw new Error("Insufficient distinct lesson variants for " + chunk.id);
}
