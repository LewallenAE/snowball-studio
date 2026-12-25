import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { caissonPilots, caissonRoadmap } from "../src/content/caisson-qualifications";

test("Caisson plans twelve sequential qualifications without publishing exercises for locked units", () => {
  assert.equal(caissonRoadmap.length, 12);
  assert.deepEqual(caissonRoadmap.filter((q) => q.status === "available").map((q) => q.id), Object.keys(caissonPilots));
  for (const [index, entry] of caissonRoadmap.entries()) {
    const previous = caissonRoadmap[index - 1];
    assert.deepEqual(entry.prerequisites, previous ? [previous.id] : []);
  }
});

test("Caisson authored cold and qualify fixtures include evidence distractors, rubrics and runnable build instructions", () => {
  const ids = new Set<string>();
  const distractorPositions = new Set<number>();
  for (const pilot of Object.values(caissonPilots)) {
    assert.ok(pilot.demo.length >= 3);
    assert.ok(pilot.guided.length >= 1 && pilot.cold.length >= 3 && pilot.qualify.length >= 2);
    for (const fixture of [...pilot.guided, ...pilot.cold, ...pilot.qualify]) {
      assert.ok(!ids.has(fixture.id), fixture.id);
      ids.add(fixture.id);
      assert.ok(fixture.id.startsWith(pilot.id));
      assert.equal(new Set(fixture.evidence).size, fixture.evidence.length);
      assert.ok(fixture.requiredEvidence.length >= 2);
      assert.ok(fixture.requiredEvidence.length < fixture.evidence.length);
      assert.ok(fixture.requiredEvidence.every((e) => fixture.evidence.includes(e)));
      assert.ok(fixture.rubric.length >= 2);
      distractorPositions.add(fixture.evidence.findIndex((e) => !fixture.requiredEvidence.includes(e)));
      if (fixture.id[4] !== "G") {
        assert.ok(fixture.practiceBuild);
        assert.equal(fixture.practiceBuild.verify, "python3 " + fixture.practiceBuild.file);
        assert.match(fixture.practiceBuild.task, /blank file/i);
      }
    }
  }
  assert.deepEqual([...distractorPositions].sort(), [0, 1, 2]);
});

test("all seven published Python demos execute and exhibit their taught observations", (t) => {
  const python = spawnSync("python3", ["--version"], { encoding: "utf8" });
  if ((python.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    t.skip("Python 3.11+ is needed to execute the demo snippets");
    return;
  }
  assert.equal(python.status, 0, python.stderr);

  const observations = [
    /^7$/m,
    /rows=2.*note.*0/m,
    /^UNSCORED: no completed probe report$/m,
    /^PASS: .+\nFAIL: .+\nUNSCORED: /m,
    /^\[\('a', 3\)\]$/m,
    /^before \[\]\nafter \[\('a', 3\)\]$/m,
    /^PASS: Independent read confirmed \[\('a', 3\)\]\nFAIL: .+independent read returned \[\]$/m,
  ];
  const demos = [...caissonPilots.Q01.demo, ...caissonPilots.Q02.demo];
  assert.equal(demos.length, observations.length);
  for (const [index, demo] of demos.entries()) {
    const result = spawnSync("python3", ["-"], {
      cwd: "examples/caisson",
      input: demo.code,
      timeout: 10000,
      encoding: "utf8",
    });
    assert.equal(result.status, 0, [demo.title, result.error, result.stderr].join("\n"));
    assert.match(result.stdout, observations[index]!, demo.title);
  }
});
