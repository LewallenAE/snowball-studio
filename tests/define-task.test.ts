import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  builder,
  taskFiles,
  reference,
  runCode,
  start,
} from "../src/app/rl-lab/define-task/task";

test("A task draft preserves edits and keeps reviewer material separate", () => {
  const draft = {
    ...reference,
    instruction: 'A "quoted" request\nwith a line break. Δ',
    rationale: "private note",
  };
  const dir = mkdtempSync(join(tmpdir(), "task-export-"));
  try {
    const write = () => {
      const result = spawnSync("python3", ["-"], {
        input: builder(draft),
        encoding: "utf8",
        cwd: dir,
      });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    const folder = write();
    assert.notEqual(write(), folder);
    for (const [name, text] of Object.entries(taskFiles(draft))) {
      assert.equal(readFileSync(join(folder, name), "utf8"), text);
    }
    const agent = readFileSync(join(folder, "instruction.md"), "utf8");
    assert.equal(agent, draft.instruction + "\n\n" + draft.scope + "\n");
    assert.ok(!agent.includes(draft.rationale));
    assert.ok(!agent.includes("35070"));
    const result = spawnSync("python3", ["-m", "compileall", "-q", folder]);
    assert.equal(result.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Baseline replay and exported probe use the same learner functions", () => {
  const draft = {
    ...start,
    truth: "def expected_variance(rows): return 11",
    compare: "def accepts(actual, expected): return 22",
  };
  const script = taskFiles(draft)["review/variance_probe.py"];
  const run = runCode(draft, 4);
  assert.equal(
    run.slice(0, -"replay()".length),
    script.split("if __name__")[0],
  );
  for (const fn of [draft.truth, draft.compare]) assert.ok(run.includes(fn));
  assert.ok(!run.includes(reference.truth));
  assert.equal(taskFiles(start)["instruction.md"].trim(), "");
});
