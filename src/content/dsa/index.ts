import { otherFamilies, twoSum, type Rung } from "../python-ladder";
import { collections } from "./collections";
import { decisions } from "./decisions";
import { graphs } from "./graphs";
import { patterns } from "./patterns";
import { priority } from "./priority";
import { scans } from "./scans";
import { search } from "./search";
import { structures } from "./structures";
import type { rep } from "./rep";

const sets = {
  ...collections,
  ...scans,
  ...priority,
  ...graphs,
  ...patterns,
  ...search,
  ...structures,
  ...decisions,
};
type Lesson = keyof typeof sets;

export type PracticeProblem = Omit<ReturnType<typeof rep>, "checks"> & {
  checks: readonly string[];
  draftId: string;
  worked?: Rung;
};

const problems = new Map<string, PracticeProblem[]>();
for (const [lesson, reps] of Object.entries(sets)) {
  problems.set(
    lesson,
    reps.map((p) => ({
      ...p,
      draftId: JSON.stringify([lesson, p.title]),
    })),
  );
}

// Fold the original worked problems into the relevant lessons. Their tab
// drafts used [family name, title], so keep those keys when moving them.
function attach(name: string, examples: readonly Rung[], lessons: Lesson[]) {
  examples.forEach((worked, i) => {
    const { title, prompt, example, checks, change: hint, lines } = worked;
    problems.get(lessons[i])!.push({
      title,
      prompt,
      example,
      checks,
      hint,
      worked,
      solution: lines.map(([code]) => code).join("\n"),
      draftId: JSON.stringify([name, title]),
    });
  });
}

attach("Two Sum & pair matching", twoSum, [
  "pyTwoSum",
  "pyTwoSum",
  "pyTwoSum",
  "pySortedPair",
  "pySortedPair",
  "pyTwoSum",
  "pyTwoSum",
  "pyTwoSum",
]);
const assignments: Lesson[][] = [
  Array(8).fill("pyParens"),
  [
    "pyDistinctWindow",
    "pyDistinctWindow",
    "pyDistinctWindow",
    "pyDistinctWindow",
    "pyDistinctWindow",
    "prefix",
    "variable",
    "fixed",
  ],
  ["heap", "push", "topk", "topk", "minimum", "push", "minimum", "topk"],
  ["bfs", "bfs", "bfs", "bfs", "kahn", "dijkstra", "dijkstra", "dijkstra"],
];
otherFamilies.forEach(({ name, rungs }, i) =>
  attach(name, rungs, assignments[i]),
);

export function practiceFor(lesson: string): readonly PracticeProblem[] {
  return problems.get(lesson) ?? [];
}
