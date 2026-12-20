import go from "./go";
import postgres from "./postgres";
import backend from "./backend";
import python from "./python";
import ai from "./ai";
import platform from "./platform";
import frontend from "./frontend";
import type { Track, Chunk } from "../legacy";
export const tracks: Track[] = [
  go,
  postgres,
  backend,
  python,
  ai,
  platform,
  frontend,
].map((units, i) => ({
  id: i + 1,
  title: [
    "Go core",
    "PostgreSQL",
    "Go backend",
    "Python & DSA",
    "Applied AI",
    "Go platform",
    "React & TypeScript",
  ][i],
  units,
}));
export const chunks = tracks.flatMap((t) => t.units.flatMap((u) => u.chunks));
export function plan(ids: string[], catalog = chunks) {
  const ordered = new Map<string, Chunk>(),
    visiting = new Set<string>();
  function visit(id: string) {
    if (ordered.has(id)) return;
    const c = catalog.find((x) => x.id === id);
    if (!c || visiting.has(id))
      throw Error("Missing or cyclic dependency " + id);
    visiting.add(id);
    c.requires.forEach(visit);
    visiting.delete(id);
    ordered.set(id, c);
  }
  ids.forEach(visit);
  return [...ordered.values()];
}
export const express = plan([
  "dirs",
  "mod",
  "clone",
  "left",
  "insert",
  "close",
]);
export const finalBoss = {
  title: "Recovery after a worker restart",
  incident:
    "A crashed evaluation worker reports the same result twice. Operators need a reliable status screen and a single recorded outcome.",
  criteria: [
    "Display run states in a typed React interface.",
    "Accept and retrieve runs through Go endpoints.",
    "Persist one outcome per run in PostgreSQL under concurrent retries.",
    "Verify both oracle and no-op baselines in an isolated Python worker.",
    "Demonstrate recovery after interrupting a worker and explain the evidence.",
  ],
};
