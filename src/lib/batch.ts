import {
  playerTableTicket,
  playerLoadId,
  playerSchemaId,
} from "../content/player-table-ticket";
import { hasNamedContract } from "./ticket-contract";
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
    ["BelowCap", "59", "177"],
    ["AtCap", "60", "180"],
    ["AboveCap", "75", "180"],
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
  if (
    prerequisite &&
    !hasNamedContract(chunk) &&
    !hasNamedContract(prerequisite)
  ) {
    for (const current of chunk.reps)
      for (const prior of prerequisite.reps) {
        yield {
          prompt:
            "Write two independent snippets in order, separated by a blank line. Each snippet has its own fixture; do not use the first snippet to set up the second.\n1. " +
            prior.prompt +
            "\n2. " +
            current.prompt,
          answer: prior.answer + "\n\n" + current.answer,
        };
      }
  }
  // Never random-join two named contracts. Reuse whole authored cases, with
  // the worked case as a recall rep. Additional pairs are independent setups
  // of this same pattern, not successive operations against one schema.
  const demo = (s: string) =>
    s.replace(/@(\d)(?!\d)/g, (_, i) => chunk.pattern.cases[0][Number(i)]);
  const worked = {
    prompt: chunk.name + " · " + demo(chunk.pattern.task),
    answer: chunk.syntax,
  };
  yield worked;
  const cases = [...chunk.reps, worked];
  for (const first of cases)
    for (const second of cases)
      if (first !== second)
        yield {
          prompt:
            "Solve both variants in order, separated by a blank line. Use a separate fresh fixture for each; do not use Part 1 to set up Part 2.\n1. " +
            first.prompt +
            "\n2. " +
            second.prompt,
          answer: first.answer + "\n\n" + second.answer,
        };
}

// Only validated model outputs reach this point. Locally authored backfill
// cannot include values or instructions from rejected model answers.
export function completeBatch(
  valid: PracticeDrill[],
  scope: Chunk[],
): PracticeDrill[] {
  if (scope[0].id === playerLoadId) {
    const schema = scope.find((item) => item.id === playerSchemaId);
    if (!schema) throw new Error("Player table lesson requires its schema");
    return ["players", "heroes", "miners", "adventurers", "champions"].map(
      (table) => ({
        ...playerTableTicket(schema, scope[0], table),
        model: "curriculum",
        fallback: true,
      }),
    );
  }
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
