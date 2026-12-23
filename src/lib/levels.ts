import type { Track } from "../content/types";

export type SavedProgress = {
  locked: string[];
  qualifiedBosses: string[];
};

export function learningLevels(tracks: readonly Track[], saved: SavedProgress) {
  const locked = new Set(saved.locked);
  const qualified = new Set(saved.qualifiedBosses);
  const bars = tracks.map((track) => {
    const ids = new Set(track.units.flatMap((u) => u.chunks.map((c) => c.id)));
    const lessons = [...ids].filter((id) => locked.has(id)).length;
    const bosses = track.units.filter((u) => qualified.has(u.title)).length;
    const total = ids.size + track.units.length;
    const done = lessons + bosses;
    return {
      id: track.id,
      title: track.title,
      lessons,
      lessonTotal: ids.size,
      bosses,
      bossTotal: track.units.length,
      done,
      total,
      complete: total > 0 && done === total,
    };
  });

  const badges = bars.filter((track) => track.complete);
  const earned = new Set(badges.map((track) => track.id));
  // Use the existing track IDs, not their display order.
  const roadmap = [
    {
      title: "Go Backend Sprint Complete",
      description:
        "You built the claim API, tested safe retries, and proved worker recovery. Next: rebuild it cold and defend a changed requirement.",
      requires: [0],
    },
    {
      title: "Backend Interview Toolkit",
      description:
        "Go Backend Sprint: Idle Engine + Python & DSA. You have a backend project story and Python coding patterns to practice in timed mocks.",
      requires: [0, 4],
    },
    {
      title: "Go Backend Portfolio Ready",
      description:
        "Go Backend Sprint: Idle Engine + Go Backend. You have a project and deeper reps in API design, Postgres, transactions, and worker recovery.",
      requires: [0, 3],
    },
    {
      title: "Go Systems Foundation",
      description:
        "Go Core & Concurrency + PostgreSQL. You can demonstrate the language, concurrent work, and durable data primitives behind a service.",
      requires: [1, 2],
    },
    {
      title: "Motherfucking Wizard",
      description: "You completed the sprint and all six skill tracks.",
      requires: tracks.map((track) => track.id),
    },
  ].map((milestone) => ({
    ...milestone,
    complete:
      milestone.requires.length > 0 &&
      milestone.requires.every((id) => earned.has(id)),
  }));

  return {
    bars,
    badges,
    milestones: roadmap.filter((milestone) => milestone.complete),
    upcoming: roadmap.filter((milestone) => !milestone.complete),
  };
}
