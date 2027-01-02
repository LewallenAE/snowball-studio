import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { lessons, provided, records } from "../src/app/rl-lab/lessons";
import { projectPython, notebook } from "../src/app/rl-lab/project";
import { pythonHarness, type PythonResult } from "../src/lib/python-runner";

function run(input: Record<string, unknown>): PythonResult {
  const py = spawnSync(
    "python3",
    [
      "-c",
      "import sys\nrequest_json = sys.stdin.read()\n" +
        pythonHarness.replace(
          "json.dumps(_run(json.loads(request_json)))",
          "print(json.dumps(_run(json.loads(request_json))))",
        ),
    ],
    { input: JSON.stringify({ ...input, lab: true }), encoding: "utf8" },
  );
  assert.equal(py.status, 0, py.stderr);
  return JSON.parse(py.stdout.trim().split("\n").at(-1)!);
}

const solutions = lessons.map((l) => l.solution);
const starters = lessons.map((l) => l.starter);

test("Billing desk · each task works independently, unfinished cells fail", () => {
  for (const [idx, l] of lessons.entries()) {
    const checks = l.tests.map((t) => t[1]);
    const setup = [provided, ...solutions.slice(0, idx)];
    const result = run({ source: [...setup, l.solution].join("\n"), checks });
    assert.equal(result.cases.length, checks.length);
    assert.ok(
      result.cases.every((t) => t.passed),
      JSON.stringify(result),
    );
    const empty = run({ source: [...setup, l.starter].join("\n"), checks });
    assert.ok(
      empty.cases.some((t) => !t.passed),
      l.id,
    );
  }
});

test("Billing desk · real five-case control run and notebook preflight", () => {
  const script = projectPython(solutions);
  const py = spawnSync("python3", ["-c", script], { encoding: "utf8" });
  assert.equal(py.status, 0, py.stderr);
  const rows = py.stdout
    .trim()
    .split("\n")
    .slice(1)
    .map((r) => JSON.parse(r));
  assert.deepEqual(
    rows.map((r) => r.id),
    records.map((r) => r[0]),
  );
  assert.ok(rows.every((r) => r.reward === 1 && r.events.length === 2));
  const cells = JSON.parse(notebook(solutions)).cells as {
    cell_type: string;
    source: string;
  }[];
  const code = cells.filter((c) => c.cell_type === "code").map((c) => c.source);
  const end = code.findIndex((c) => c.startsWith("%pip"));
  assert.ok(end > 0);
  const check = spawnSync("python3", ["-c", code.slice(0, end).join("\n")], {
    encoding: "utf8",
  });
  assert.equal(check.status, 0, check.stderr);
  assert.equal(check.stdout, py.stdout);
  assert.ok(code.some((c) => c.includes("loss.backward()")));
  assert.ok(code.some((c) => c.includes("PeftModel.from_pretrained")));
});

test("Billing desk · no fallback solutions in exports", () => {
  for (const body of [projectPython(starters), notebook(starters)]) {
    assert.ok(body.includes("NotImplementedError"));
    assert.ok(!body.includes("return ACTIONS[scores.index"));
  }
});
