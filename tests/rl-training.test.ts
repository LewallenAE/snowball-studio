import assert from "node:assert/strict";
import { test } from "node:test";
import {
  actTraining,
  initialTraining,
  normalized,
  normalizedFunction,
  parseTraining,
  trainingSteps,
  trainingView,
  trainingSameOrigin,
} from "../src/lib/rl-training";
import type { TrainingState } from "../src/lib/rl-training-types";
import type { GradeDefense } from "../src/lib/caisson";

const approve: GradeDefense = async ({ fixture }) => ({
  inScope: true,
  hits: [...fixture.rubric],
});
const deny: GradeDefense = async () => ({ inScope: true, hits: [] });
const needs = (
  state: TrainingState,
  action: "advance" | "submit",
  answer = "",
) => ({ action, version: state.version, answer });

test("the authored sequence includes 12 ordered steps and one worked example + three reps per move", () => {
  assert.deepEqual(
    trainingSteps.map((s) => s.id),
    Array.from({ length: 12 }, (_, i) => i + 1),
  );
  for (const step of trainingSteps) {
    assert.ok(step.moves.length >= 2);
    assert.equal(step.defense.length, 2);
    assert.equal(step.defenseRetry.length, 2);
    assert.notEqual(step.cold.prompt, step.coldRetry.prompt);
    assert.ok(
      [step.cold, step.coldRetry, ...step.defense, ...step.defenseRetry].every(
        (fixture) => fixture.feedback && fixture.rubric.length >= 2,
      ),
    );
    for (const move of step.moves) {
      assert.ok(move.demo.trim().length > 0);
      assert.equal(move.practice.length, 2);
      assert.ok(
        [move.imitate, ...move.practice].every(
          (rep) => rep.answers.length > 0 && rep.feedback,
        ),
      );
    }
  }
  assert.equal(
    trainingSteps.reduce((total, step) => total + step.moves.length, 0),
    32,
  );
});

test("keep the current example visible in guided work without leaking future topics or answers", () => {
  for (const phase of [
    "explain",
    "demonstrate",
    "imitate",
    "practice",
    "cold",
    "defense",
  ] as const) {
    const value = trainingView({ ...initialTraining, phase }, true, true);
    const guided = ["demonstrate", "imitate", "practice"].includes(phase);
    assert.equal(Object.hasOwn(value, "demo"), guided);
    if (guided) assert.equal(value.demo?.body, trainingSteps[0].moves[0].demo);
    assert.doesNotMatch(
      JSON.stringify(value),
      /forbidden_forward_topics|Grader-First Validation|"rubric"|"answers"|expected_matches: int/,
    );
  }
  assert.equal(normalized("x : int"), normalized("x:int"));
  assert.notEqual(normalized("--network none"), normalized("- - network none"));
  assert.notEqual(normalized('stdout="a  b"'), normalized('stdout="a b"'));
});

test("full path walks all moves, requires evidence in cold and both defenses, and never passes a missing rubric hit", async () => {
  let state = initialTraining;
  for (const step of trainingSteps) {
    assert.equal(state.step, step.id);
    for (const [moveIndex, move] of step.moves.entries()) {
      assert.equal(state.move, moveIndex);
      state = (await actTraining(state, needs(state, "advance"), true, approve))
        .state;
      assert.equal(state.phase, "demonstrate");
      state = (await actTraining(state, needs(state, "advance"), true, approve))
        .state;
      await assert.rejects(
        actTraining(state, needs(state, "advance"), true, approve),
        /correct rep/,
      );
      const failed = await actTraining(
        state,
        needs(state, "submit", "irrelevant response"),
        true,
        approve,
      );
      assert.equal(failed.passed, false);
      assert.equal(failed.state.phase, "imitate");
      state = (
        await actTraining(
          failed.state,
          needs(failed.state, "submit", move.imitate.answers[0]),
          true,
          approve,
        )
      ).state;
      for (const rep of move.practice) {
        assert.equal(state.phase, "practice");
        state = (
          await actTraining(
            state,
            needs(state, "submit", rep.answers[0]),
            true,
            approve,
          )
        ).state;
      }
    }
    assert.equal(state.phase, "cold");
    await assert.rejects(
      actTraining(
        state,
        needs(state, "submit", "code and evidence"),
        false,
        approve,
      ),
      /not enabled/,
    );
    const failure = (
      await actTraining(
        state,
        needs(state, "submit", "no evidence"),
        true,
        deny,
      )
    ).state;
    assert.equal(failure.step, step.id);
    assert.equal(failure.phase, "cold");
    assert.equal(failure.variant, 1);
    assert.notEqual(
      trainingView(state, true, true).text,
      trainingView(failure, true, true).text,
    );
    state = (
      await actTraining(
        failure,
        needs(failure, "submit", "mock graded code and evidence"),
        true,
        approve,
      )
    ).state;
    assert.equal(state.phase, "defense");
    assert.equal(state.rep, 0);
    state = (
      await actTraining(
        state,
        needs(state, "submit", "mock first defense"),
        true,
        approve,
      )
    ).state;
    assert.equal(state.step, step.id);
    assert.equal(state.rep, 1);
    state = (
      await actTraining(
        state,
        needs(state, "submit", "mock second defense"),
        true,
        approve,
      )
    ).state;
    assert.match(state.status, new RegExp(`PASS — STEP ${step.id} AUTOMATIC`));
  }
  assert.equal(state.phase, "complete");
  await assert.rejects(
    actTraining(state, needs(state, "advance"), true, approve),
    /correct rep/,
  );
});

test("coerced and stale requests cannot skip a step", async () => {
  assert.equal(parseTraining({ action: "advance", version: "0" }), null);
  assert.equal(
    parseTraining({ action: "submit", version: 0, answer: "" }),
    null,
  );
  const advance = parseTraining({
    action: "advance",
    version: 0,
    phase: "complete",
    step: 12,
  });
  assert.ok(advance);
  assert.equal(
    (await actTraining(initialTraining, advance, true, approve)).state.phase,
    "demonstrate",
  );
  await assert.rejects(
    actTraining({ ...initialTraining, version: 2 }, advance, true, approve),
    /changed/,
  );
});

test("training origin checks handle Next hostname normalization without trusting forwarded Host", () => {
  const req = (origin: string, host: string) =>
    new Request("http://localhost:3201/api/rl-training", {
      method: "POST",
      headers: { origin, host, "x-forwarded-host": "outside.example" },
    });
  assert.equal(
    trainingSameOrigin(req("http://127.0.0.1:3201", "127.0.0.1:3201")),
    true,
  );
  assert.equal(
    trainingSameOrigin(req("https://preview.example", "preview.example")),
    true,
  );
  assert.equal(
    trainingSameOrigin(req("https://outside.example", "preview.example")),
    false,
  );
  assert.equal(
    trainingSameOrigin(req("http://preview.example", "preview.example")),
    false,
  );
});

test("Step 1 requires complete function reps and tolerates ordinary Python formatting", async () => {
  const step = trainingSteps[0];
  for (const move of step.moves) {
    for (const rep of [move.imitate, ...move.practice]) {
      assert.equal(rep.kind, "python-function");
      assert.ok(rep.answers.every((answer) => normalizedFunction(answer)));
    }
  }
  const state = { ...initialTraining, phase: "imitate" as const };
  const oneLine = await actTraining(
    state,
    needs(state, "submit", "expected_accepted_ids: int"),
    true,
    approve,
  );
  assert.equal(oneLine.passed, false);
  const answer = step.moves[0].imitate.answers[0];
  const noIndent = answer.replaceAll("    ", "");
  assert.notEqual(normalizedFunction(noIndent), normalizedFunction(answer));
  assert.equal(
    normalizedFunction(answer.replaceAll("    ", "  ")),
    normalizedFunction(answer),
  );
  assert.equal(
    normalizedFunction(answer + " # explanation"),
    normalizedFunction(answer),
  );
  const next = await actTraining(
    state,
    needs(state, "submit", answer),
    true,
    approve,
  );
  assert.equal(next.state.phase, "practice");
});
