import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceMicro,
  checkDeclaration,
  currentRep,
  demo,
  readMicroState,
  start,
  type MicroState,
} from "../src/content/rl-micro-loop";

test("the worked line and runnable model teach the same move", () => {
  assert.equal(demo.line, "expected_rows: int");
  assert.ok(demo.code.includes("    " + demo.line + "\n"));
  assert.match(demo.command, /python task_contract\.py$/);
});

test("guided and cold reps reject defaults, optional fields, wrong names, and extra code", () => {
  const field = "expected_accepted_ids";
  for (const bad of [
    "expected_accepted_ids = 3",
    "expected_accepted_ids: int = 3",
    "expected_accepted_ids: int | None",
    "expected_accepted_ids: list[int]",
    "expected_rows: int",
    "expected_accepted_ids: int\nprint(1)",
    "expected_accepted_ids: int; next_field: int",
    "# expected_accepted_ids: int",
  ])
    assert.equal(checkDeclaration(bad, field).passed, false, bad);
  assert.equal(
    checkDeclaration("    expected_accepted_ids : int  # expected count", field)
      .passed,
    true,
  );
});

test("one move progresses through explain, demo, imitation, and two checked cold reps", () => {
  let state = advanceMicro(start);
  assert.equal(state.stage, "demonstrate");
  assert.equal(currentRep(state), null);
  state = advanceMicro(state);
  assert.equal(state.stage, "imitate");
  assert.deepEqual(advanceMicro(state), state);
  const wrong = {
    ...state,
    draft: "expected_accepted_ids: str",
    checked: "expected_accepted_ids: str",
  };
  assert.deepEqual(advanceMicro(wrong), wrong);
  const right = (s: MicroState, field: string) =>
    advanceMicro({ ...s, draft: field + ": int", checked: field + ": int" });
  state = right(state, "expected_accepted_ids");
  assert.equal(state.stage, "practice");
  assert.equal(state.draft, "");
  assert.equal(currentRep(state)?.field, "expected_packages");
  state = right(state, "expected_packages");
  assert.equal(currentRep(state)?.field, "expected_matches");
  state = right(state, "expected_matches");
  assert.equal(state.stage, "complete");
  assert.deepEqual(advanceMicro(state), state);
});

test("saved drafts restore safely without reusing checked evidence for edited code", () => {
  assert.deepEqual(readMicroState("{bad"), start);
  const draft: MicroState = {
    stage: "practice",
    practiceIndex: 1,
    draft: "expected_matches: int",
    checked: null,
  };
  assert.deepEqual(readMicroState(JSON.stringify(draft)), draft);
  assert.deepEqual(
    readMicroState(JSON.stringify({ ...draft, checked: "prior answer" })),
    start,
  );
  assert.deepEqual(
    readMicroState(JSON.stringify({ ...draft, practiceIndex: 8 })),
    start,
  );
});
