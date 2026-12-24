import assert from "node:assert/strict";
import test from "node:test";
import {
  checkRecallStep,
  sprintRecall,
  sprintRecallIds,
} from "../src/content/sprint-recall";
import { modules } from "../src/content/tracks";

const tickets = modules[0].units;

test("each of the seven build tickets has a complete typing walkthrough for each lesson", () => {
  assert.equal(tickets.length, 7);
  const lessons = tickets.flatMap((ticket) => ticket.chunks);
  assert.deepEqual(
    new Set(sprintRecallIds),
    new Set(lessons.map(({ id }) => id)),
  );
  for (const { id, syntax } of lessons) {
    const { kind, steps } = sprintRecall(id, syntax);
    assert.ok(steps.length >= 1);
    const pieces = steps.flatMap(({ code }) =>
      code.split("\n").filter((line) => line.trim()),
    );
    assert.deepEqual(
      pieces,
      syntax.split("\n").filter((line) => line.trim()),
      id,
    );
    for (const [i, step] of steps.entries()) {
      assert.ok(step.instruction.trim(), id);
      assert.equal(
        step.expected
          .split("\n")
          .filter((line) => line.trim())
          .join("\n"),
        steps
          .slice(0, i + 1)
          .flatMap(({ code }) => code.split("\n").filter((line) => line.trim()))
          .join("\n"),
        id,
      );
      assert.equal(
        checkRecallStep(step.expected, step.expected, kind),
        null,
        id,
      );
      if (i > 0)
        assert.notEqual(
          checkRecallStep(step.code, step.expected, kind),
          null,
          id,
        );
      if (i + 1 < steps.length)
        assert.notEqual(checkRecallStep(syntax, step.expected, kind), null, id);
    }
    assert.equal(
      checkRecallStep(steps.at(-1)!.expected, syntax, kind),
      null,
      id,
    );
  }
});

test("YAML rejects different nesting, Go accepts tab indentation, and shell flags stay literal", () => {
  assert.match(
    checkRecallStep("services:\ndb:", "services:\n  db:", "yaml")!,
    /indentation on line 2/,
  );
  assert.equal(
    checkRecallStep("\treturn pool, nil", "    return pool, nil", "go"),
    null,
  );
  assert.notEqual(
    checkRecallStep(
      "mkdir - p internal/store",
      "mkdir -p internal/store",
      "literal",
    ),
    null,
  );
});
