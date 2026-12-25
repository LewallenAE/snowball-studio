import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { aiEvalReps } from "../src/content/ai-eval-lane";
import { aiProject } from "../src/content/ai-project";
import { tracks } from "../src/content/tracks";

test("each Caisson build unit has its real files, executable commands and linked Boss criteria", () => {
  const track = tracks.find(({ id }) => id === 5)!;
  assert.equal(track.units.length, 6);
  assert.equal(aiProject.length, track.units.length);
  assert.equal(track.units.reduce((n, u) => n + u.chunks.length, 0), 55);
  for (const [index, { boss, chunks }] of track.units.entries()) {
    const ids = new Set(chunks.map(({ id }) => id));
    assert.equal(boss.criterionLessons?.length, boss.criteria.length);
    for (const links of boss.criterionLessons!) {
      assert.ok(links.length > 0 && links.every((id) => ids.has(id)));
    }
    for (const file of aiProject[index]!.files) {
      assert.ok(existsSync(join("examples/caisson", file)), file);
    }
    assert.match(aiProject[index]!.commands, /python3|uv sync/);
  }
  const chunks = track.units.flatMap(({ chunks }) => chunks);
  const schema = chunks.find(({ id }) => id === "pairSchema")!;
  assert.ok([schema.syntax, ...schema.reps.map(({ answer }) => answer)].every((s) => s.includes("margin:")));
});

test("Caisson download matches authored files, and the executable lab passes", (t) => {
  const isPython = spawnSync("python3", ["--version"], { encoding: "utf8" });
  if (isPython.error?.message.includes("ENOENT")) {
    t.skip("Python 3.11+ is needed for the executable Caisson checks");
    return;
  }
  assert.equal(isPython.status, 0, isPython.stderr);
  const artifact = spawnSync("python3", ["scripts/build-caisson-download.py", "--check"], { encoding: "utf8" });
  assert.equal(artifact.status, 0, artifact.stderr);
  const lab = spawnSync("python3", ["-m", "unittest", "discover", "-s", "tests", "-v"], {
    cwd: "examples/caisson",
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(lab.status, 0, [lab.error, lab.stdout, lab.stderr].join("\n"));
  assert.match(lab.stderr, /Ran \d+ tests/);
  assert.doesNotMatch(lab.stderr, /skipped/i);
});

test("the eval lane is a progressive four-rep path independent of model training", () => {
  assert.equal(aiEvalReps.length, 4);
  for (const rep of aiEvalReps) {
    assert.ok(rep.prerequisite && rep.worked && rep.drill && rep.pass);
    assert.match(rep.command, /python3 -m eval_lane/);
    assert.doesNotMatch(rep.command, /caisson.training/);
  }
  const listing = spawnSync("python3", ["-m", "zipfile", "-l", "public/caisson/candidate.zip"], { encoding: "utf8" });
  assert.equal(listing.status, 0, listing.stderr);
  assert.match(listing.stdout, /TASK\.md/);
  assert.match(listing.stdout, /test_importer\.py/);
  assert.doesNotMatch(listing.stdout, /grade\.py|oracle|alternate|blind_sample|near_miss|eval_lane/);
});
