import assert from "node:assert/strict";
import test from "node:test";
import {
  curriculum,
  curriculumSteps,
} from "../src/content/caisson-qualifications";
import { bloomLevels } from "../src/lib/caisson-types";

const normalize = (text: string) =>
  " " +
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim() +
  " ";

test("PDF curriculum has five ordered boundary contracts and 156 scoped interview gates", () => {
  assert.deepEqual(
    curriculum.stages.map((stage) => stage.id),
    curriculum.study_order,
  );
  assert.deepEqual(
    curriculum.design_order,
    [...curriculum.study_order].reverse(),
  );
  assert.deepEqual(
    curriculum.stages.map((stage) => stage.subprocesses.length),
    [5, 5, 5, 5, 6],
  );
  assert.equal(
    new Set(curriculumSteps.map(({ subprocess }) => subprocess.id)).size,
    26,
  );
  for (const stage of curriculum.stages)
    assert.ok(
      stage.entry_boundary && stage.exit_boundary && stage.boundaryRule,
    );
  for (const [index, { subprocess }] of curriculumSteps.entries()) {
    assert.deepEqual(
      subprocess.gates.map((gate) => gate.level),
      bloomLevels,
    );
    for (const gate of subprocess.gates) {
      assert.ok(
        gate.prompt && gate.interview_probes[0] && gate.pass_criteria[0],
      );
      for (const text of [
        subprocess.reference,
        gate.prompt,
        ...gate.interview_probes,
        ...gate.pass_criteria,
        gate.fixture ?? "",
      ]) {
        for (const concept of gate.forbidden_forward_concepts)
          assert.ok(
            !normalize(text).includes(normalize(concept)),
            `${subprocess.id} leaks ${concept}`,
          );
      }
      assert.deepEqual(
        gate.forbidden_forward_concepts,
        curriculumSteps
          .slice(index + 1)
          .flatMap((item) => item.subprocess.concepts),
      );
    }
  }
});
