import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { concepts } from "../src/app/dsa-data";
import { practiceFor } from "../src/content/dsa";
import { otherFamilies, twoSum } from "../src/content/python-ladder";
import { tracks } from "../src/content/tracks";
import { parseMentorRequest } from "../src/lib/mentor";
import { pythonHarness } from "../src/lib/python-runner";

const course = tracks.find((t) => t.id === 4)!;
const lessons = course.units.flatMap((u) => u.chunks.map((c) => c.id));
const problems = lessons.flatMap(practiceFor);

test("Each DSA lesson offers distinct Python variations with independent drafts", () => {
  assert.equal(course.units.length, 9);
  assert.equal(lessons.length, 63);
  for (const id of lessons) {
    assert.ok(concepts[id], id);
    const all = practiceFor(id);
    const reps = all.filter((p) => !p.worked);
    assert.equal(reps.length, 3, id);
    assert.equal(new Set(all.map((p) => p.title)).size, all.length, id);
    for (const field of ["prompt", "solution", "checks"] as const) {
      assert.equal(
        new Set(reps.map((p) => JSON.stringify(p[field]))).size,
        reps.length,
        id + " " + field,
      );
    }
    for (const p of reps) {
      assert.ok(p.hint && p.example && new Set(p.checks).size >= 3, p.title);
    }
  }
  assert.equal(new Set(problems.map((p) => p.draftId)).size, problems.length);
});

test("Every worked problem retains its original tab draft key", () => {
  const expected = [
    { name: "Two Sum & pair matching", rungs: twoSum },
    ...otherFamilies,
  ].flatMap(({ name, rungs }) =>
    rungs.map((p) => JSON.stringify([name, p.title])),
  );
  assert.deepEqual(
    problems
      .filter((p) => p.worked)
      .map((p) => p.draftId)
      .sort(),
    expected.sort(),
  );
});

test("All practice solutions pass their cases with the Python editor harness", () => {
  const script =
    "import sys\n" +
    pythonHarness.split("json.dumps(_run")[0] +
    `
for item in json.load(sys.stdin):
    result = _run(item)
    assert result['cases'] and all(c['passed'] for c in result['cases']), (item['title'], result)
`;
  const input = problems.map((p) => ({
    title: p.title,
    source: p.solution,
    checks: p.checks,
    anyPair: !!p.worked?.anyPair,
  }));
  const run = spawnSync("python3", ["-c", script], {
    input: JSON.stringify(input),
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
});

test("Mentor only accepts a real problem within the selected DSA lesson", () => {
  const item = practiceFor("pyParens")[0];
  const ask = (chunk: string) =>
    parseMentorRequest({
      target: { kind: "dsa-practice", chunk, problem: item.title },
      question: "One hint?",
      history: [],
    });
  assert.equal(ask("list"), null);
  const result = ask("pyParens");
  assert.ok(result);
  assert.equal(result.context.problem, item.prompt);
  assert.equal("solution" in result.context, false);
});
