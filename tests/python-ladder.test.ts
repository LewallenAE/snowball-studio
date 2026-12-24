import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { ranks, twoSum, otherFamilies } from "../src/content/python-ladder";
import { tracks } from "../src/content/tracks";

test("Every Python ladder family provides all eight levels with real prerequisite links", () => {
  const ids = new Set(
    tracks[3].units.flatMap((u) => u.chunks.map((c) => c.id)),
  );
  assert.equal(otherFamilies.length + 1, 5);
  for (const [name, rungs] of [
    ["Two Sum & pair matching", twoSum] as const,
    ...otherFamilies.map((family) => [family.name, family.rungs] as const),
  ]) {
    assert.equal(rungs.length, ranks.length, name);
    assert.equal(
      new Set(rungs.map(({ title }) => title)).size,
      ranks.length,
      name,
    );
  }
  assert.equal(ranks.at(-1), "Motherfucking Wizard");
  for (const rung of [...twoSum, ...otherFamilies.flatMap((f) => f.rungs)]) {
    assert.ok(rung.prerequisites.length && rung.checks.length >= 3);
    assert.ok(rung.reasoning && rung.trace && rung.trap && rung.change);
    for (const [id] of rung.prerequisites) assert.ok(ids.has(id), id);
    for (const [code, why] of rung.lines)
      assert.ok(code.trim() && why.trim() && !code.includes("\n"), rung.title);
  }
});

test("every runnable Python answer passes its displayed test cases", () => {
  for (const rung of [...twoSum, ...otherFamilies.flatMap((f) => f.rungs)]) {
    const python =
      rung.lines.map(([line]) => line).join("\n") +
      "\n" +
      rung.checks.join("\n");
    const result = spawnSync("python3", ["-"], {
      input: python,
      encoding: "utf8",
    });
    assert.equal(
      result.status,
      0,
      rung.title + ": " + (result.error || result.stderr),
    );
  }
});
