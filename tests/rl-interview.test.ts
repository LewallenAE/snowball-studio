import assert from "node:assert/strict";
import { test } from "node:test";
import {
  artifact,
  drillStages,
  guide,
  guideHash,
  interviewCommand,
  roadmap,
} from "../src/content/rl-interview";
import { parseMentorRequest } from "../src/lib/mentor";

test("the release contains exactly Modules 0 and 1 and preserves Module 1 section order", () => {
  assert.equal(guide.length, 2);
  assert.equal(roadmap.length, 9);
  assert.match(guide[0], /^# Module 0/);
  assert.match(guide[1], /^# Module 1/);
  assert.deepEqual(
    [...guide[1].matchAll(/^## (\d)\. /gm)].map((match) => Number(match[1])),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  assert.equal([...guide[1].matchAll(/^### [A-D]\. /gm)].length, 4);
  assert.equal(guide[1].match(/^```/gm)?.length, 6);
});

test("commands open only available modules and never advance to future content", () => {
  assert.deepEqual(interviewCommand(" NEXT ", 0), { kind: "guide", module: 1 });
  assert.deepEqual(interviewCommand("NEXT", 1), { kind: "locked", module: 2 });
  for (const command of ["BUILD", "CODE", "COACH", "DRILL", "ARTIFACT"]) {
    for (let module = 2; module <= 8; module++) {
      assert.deepEqual(interviewCommand(`${command} ${module}`, 1), {
        kind: "locked",
        module,
      });
    }
  }
  for (const command of ["CODE", "COACH", "DRILL", "ARTIFACT"]) {
    assert.deepEqual(interviewCommand(`${command} 1`, 1), {
      kind: command.toLowerCase(),
    });
  }
  assert.deepEqual(interviewCommand("BUILD 100", 1), { kind: "invalid" });
  assert.equal(guideHash.test("#rl-interview-1"), true);
  assert.equal(guideHash.test("#rl-interview-2"), false);
  assert.equal(guideHash.test("#caisson-Q01"), false);
});

test("mentor only receives authored current-module context and never the build answer in practice modes", () => {
  const request = (module: number, practice: string) =>
    parseMentorRequest({
      target: { kind: "rl-interview", module, practice, injected: "override" },
      question: "Review what I wrote.",
      history: [],
    });
  assert.equal(request(2, "guide"), null);
  assert.equal(request(0, "artifact"), null);
  assert.equal(request(1, "other"), null);
  const coach = JSON.stringify(request(1, "coach"));
  assert.match(coach, /Ticket 1 only/);
  assert.doesNotMatch(coach, /override|Docker|Ticket 2/);
  assert.equal(drillStages.length, 5);
  assert.ok(
    artifact.split("\n").length >= 25 && artifact.split("\n").length <= 45,
  );
});
