import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import {
  checkSpec,
  taskExample,
  toolChecks,
  toolExample,
} from "../src/content/rl-workshop";
import { runOfflinePythonChecks } from "../src/lib/mini-python";

const answer = (action: string) =>
  toolExample
    .replaceAll("ReferralToolCall", "TicketToolCall")
    .replaceAll("record_id", "ticket_id")
    .replaceAll('"route"', JSON.stringify(action));

test("task rep requires the exact ID, expected queue, and exactly one handoff", () => {
  const billing = taskExample
    .replaceAll("R17", "T24")
    .replace("cardiology", "billing");
  const disputes = billing.replace("billing", "disputes");
  assert.deepEqual(checkSpec(billing, "T24", "billing", 1), []);
  assert.deepEqual(checkSpec(disputes, "T24", "disputes", 1), []);
  assert.equal(checkSpec(billing, "T24", "disputes", 1).length, 1);
  assert.equal(
    checkSpec(billing.replaceAll("T24", "T240"), "T24", "billing", 1).length,
    2,
  );
  assert.equal(
    checkSpec(billing.replace('count": 1', 'count": 2'), "T24", "billing", 1)
      .length,
    1,
  );
  assert.equal(checkSpec("null", "T24", "billing", 1).length, 4);
  assert.equal(checkSpec("{", "T24", "billing", 1).length, 1);
});

test("Python simulator verifies positive calls and rejects relaxed schemas", () => {
  for (const action of ["route", "review"]) {
    const checks = toolChecks(action).map((item) => item.check);
    const valid = runOfflinePythonChecks(answer(action), checks);
    assert.equal(valid.error, undefined);
    assert.equal(valid.cases.length, checks.length);
    assert.ok(
      valid.cases.every((c) => c.passed),
      JSON.stringify(valid),
    );
    const permissive = runOfflinePythonChecks(
      answer(action).replace('"forbid"', '"ignore"'),
      checks,
    );
    assert.equal(permissive.cases[4]?.passed, false);
  }
});

test("reference and drill checks run under actual Python with Pydantic v2 when installed", (t) => {
  const env = spawnSync("python3", [
    "-c",
    "import pydantic; assert pydantic.__version__.startswith('2.')",
  ]);
  if (env.status !== 0) return t.skip("Python with Pydantic v2 not installed");
  for (const source of [
    toolExample,
    ...["route", "review"].map((action) =>
      [answer(action), ...toolChecks(action).map((item) => item.check)].join(
        "\n",
      ),
    ),
  ]) {
    const run = spawnSync("python3", ["-c", source], {
      encoding: "utf8",
      timeout: 5000,
    });
    assert.equal(run.status, 0, run.stderr);
  }
});
