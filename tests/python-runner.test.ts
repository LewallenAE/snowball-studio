import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { twoSum, otherFamilies } from "../src/content/python-ladder";
import { pythonHarness, type PythonResult } from "../src/lib/python-runner";

function run(source: string, checks: readonly string[], anyPair = false) {
  const process = spawnSync(
    "python3",
    [
      "-c",
      "import sys\nrequest_json = sys.stdin.read()\n" +
        pythonHarness.replace(
          "json.dumps(_run(json.loads(request_json)))",
          "print(json.dumps(_run(json.loads(request_json))))",
        ),
    ],
    {
      input: JSON.stringify({ source, checks, anyPair }),
      encoding: "utf8",
    },
  );
  assert.equal(process.status, 0, process.stderr);
  return JSON.parse(process.stdout) as PythonResult;
}

test("runner passes the worked solution for every DSA rung", () => {
  for (const rung of [
    ...twoSum,
    ...otherFamilies.flatMap((family) => family.rungs),
  ]) {
    const source = rung.lines.map(([line]) => line).join("\n");
    const result = run(source, rung.checks, rung.anyPair);
    assert.equal(result.cases.length, rung.checks.length, rung.title);
    assert.ok(
      result.cases.every((item) => item.passed),
      JSON.stringify({ title: rung.title, result }),
    );
  }
});

test("runner reports actual values, syntax errors, missing functions, and alternative pair answers", () => {
  const [rung] = twoSum;
  const wrong = run(
    "def solve(nums, target):\n    return []",
    rung.checks,
    true,
  );
  assert.deepEqual(
    wrong.cases.map((c) => c.passed),
    [false, false, true],
  );
  assert.equal(wrong.cases[0].actual, "[]");
  assert.match(wrong.cases[0].expected!, /adds to 6/);
  assert.match(run("def solve(", rung.checks).error!, /SyntaxError/);
  assert.match(
    run("x = 3", rung.checks).cases[0].error!,
    /Define a function named solve/,
  );
  const sorted = twoSum[3];
  const alternative = run(
    "def solve(nums, target):\n    return [2, 1]",
    sorted.checks.slice(0, 1),
    true,
  );
  assert.equal(alternative.cases[0].passed, true);
});
