import go from "./go";
import postgres from "./postgres";
import backend from "./backend";
import python from "./python";
import ai from "./ai";
import platform from "./platform";
import raven from "./raven";

import type { Track, Chunk } from "../types";
export const tracks: Track[] = [
  go,
  postgres,
  backend,
  python,
  ai,
  platform,
].map((units, i) => ({
  id: i + 1,
  title: [
    "Go Core & Concurrency",
    "PostgreSQL",
    "Go Backend",
    "Python & DSA",
    "Applied AI & Post-Training",
    "Go Platform",
  ][i],
  units,
}));
export const milestones = raven;
export const express = milestones.flatMap((u) => u.chunks);
const base = tracks.flatMap((t) => t.units.flatMap((u) => u.chunks));
export const chunks = [
  ...base,
  ...express.filter((c) => !base.some((b) => b.id === c.id)),
];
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
export const modules = [
  { id: 0, title: "Go Backend Sprint: Idle Engine", units: milestones },
  tracks[0],
  tracks[1],
  tracks[2],
  tracks[4],
  tracks[3],
  tracks[5],
];
