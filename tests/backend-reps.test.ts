import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { buildRep, scenario, validScenario } from "../src/lib/backend-reps";
import { pythonHarness, type PythonResult } from "../src/lib/python-runner";

function run(skill: number, source: string) {
  const checks = buildRep(skill, scenario(0)).checks.map((c) => c.code);
  const result = spawnSync(
    "python3",
    [
      "-c",
      "import sys\nrequest_json=sys.stdin.read()\n" +
        pythonHarness +
        "\nprint(json.dumps(_run(json.loads(request_json))))",
    ],
    {
      input: JSON.stringify({ source, checks, backend: true }),
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 0, result.stderr);
  const { cases } = JSON.parse(result.stdout) as PythonResult;
  assert.equal(cases.length, checks.length);
  return cases;
}

test("backend checks accept working submissions across all five skills", () => {
  const model = `from dataclasses import dataclass
@dataclass
class Expense:
    expense_id: str
    cents: int
    status: str = "submitted"`;
  const change = `
    def approve(self):
        if self.status != 'submitted': raise ValueError
        self.status = 'approved'`;
  const validation = `def validate_cents(value):
    if type(value) is not int: raise TypeError
    if not 1 <= value <= 5000: raise ValueError
    return value`;
  const aggregate =
    model +
    `
def total_cents(records):
    totals = {}
    for r in records:
        if r.status == "approved":
            totals[r.expense_id] = totals.get(r.expense_id,0) + r.cents
    return totals`;
  const integrated =
    model +
    change.replace(
      "if self.status",
      "if type(self.cents) is not int or not 1 <= self.cents <= 5000 or self.status",
    );
  [model, model + change, validation, aggregate, integrated].forEach(
    (code, i) => {
      for (const item of run(i, code)) assert.ok(item.passed, item.error);
    },
  );
});
test("rejected operations cannot mutate state", () => {
  const source = buildRep(1, scenario(0)).starter.replace(
    "pass",
    "self.status = 'approved'\n        raise ValueError",
  );
  assert.match(run(1, source)[2].error ?? "", /changed the record/);
});
test("generated names must be safe, distinct Python identifiers", () => {
  for (let i = 0; i < 40; i++) assert.ok(validScenario(scenario(i)));
  for (const metric of ["expense_id", "class", "x()", "approve", "status"])
    assert.equal(validScenario({ ...scenario(0), metric }), false);
});
