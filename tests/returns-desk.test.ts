import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  code,
  steps,
  program,
  exportDraft,
  type Notebook,
  type Drafts,
} from "../src/app/rl-lab/returns-desk/pilot";

function load(suffix: string): Notebook {
  return JSON.parse(
    readFileSync(`examples/returns-desk/Returns-desk${suffix}.ipynb`, "utf8"),
  );
}
const student = load(""),
  worked = load("-worked");
test("Returns desk • editable steps match notebook blanks and export exact drafts", () => {
  const ids = student.cells.flatMap((c, n) =>
    c.cell_type === "code" &&
    (c.source.join("").includes("✎") || c.source[0].startsWith("decision ="))
      ? [n]
      : [],
  );
  assert.deepEqual(
    steps.map((s) => s.cell),
    ids,
  );
  for (const step of steps) {
    assert.equal(worked.cells[step.cell].cell_type, "code");
    for (const n of [
      ...(step.recorded ?? []),
      ...(step.exampleResult ? [step.exampleResult] : []),
    ])
      assert.ok(worked.cells[n].outputs?.length);
  }
  const edited = exportDraft(student, {
    6: "# my draft\n",
    44: "",
    60: "my memo",
  });
  assert.equal(code(edited, 6), "# my draft\n");
  assert.equal(code(edited, 44), "");
  assert.equal(code(edited, 60), "my memo");
  assert.equal(code(edited, 13), code(student, 13));
  assert.match(code(student, 6), /✎/);
});
test("Returns desk • browser steps replay the learner's code in sequence", () => {
  const drafts: Drafts = {};
  const cwd = mkdtempSync(join(tmpdir(), "returns-test-"));
  try {
    for (const [i, step] of steps.entries()) {
      if (step.recorded) break;
      drafts[step.cell] = code(worked, step.cell);
      const result = spawnSync("python3", ["-c", program(student, drafts, i)], {
        cwd,
        encoding: "utf8",
      });
      assert.equal(result.status, 0, result.stderr);
      assert.ok(result.stdout.trim());
    }
    drafts[6] = "def approved_before_write(events): return False";
    const failed = spawnSync("python3", ["-c", program(student, drafts, 3)], {
      cwd,
      encoding: "utf8",
    });
    assert.match(failed.stderr, /A prior customer approval should count/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
