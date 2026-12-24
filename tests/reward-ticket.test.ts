import assert from "node:assert/strict";
import test from "node:test";
import type { PoolClient } from "pg";
import {
  clarifyRewardTestPrompt,
  rewardFixture,
  rewardBuildFixture,
} from "../src/content/reward-test";
import { chunks } from "../src/content/tracks";
import { generateSnowballBatch, gradeSnowball } from "../src/lib/instructor";
import { getDrill, history } from "../src/lib/practice";

const prior = chunks.find((c) => c.id === "riReward")!;
const boundary = chunks.find((c) => c.id === "riTest")!;

test("reward boundary batch is five distinct tests of a supplied fixture", async () => {
  const drills = await generateSnowballBatch(
    boundary,
    [prior],
    [prior.id],
    undefined,
  );
  assert.equal(new Set(drills.map((d) => d.prompt)).size, 5);
  assert.equal(new Set(drills.map((d) => d.solution)).size, 5);
  for (const drill of drills) {
    assert.equal(drill.model, "curriculum");
    assert.ok(drill.prompt.includes(rewardBuildFixture));
    assert.match(drill.solution, /got := credits\(/);
    assert.doesNotMatch(drill.solution, /func credits/);
  }
});

test("saved tokens / credits drill carries the same fixture on display and grading", async (t) => {
  const legacy =
    "Write two independent snippets in order, separated by a blank line.\n1. Clamp and calculate a reward · Write tokens: return nothing for nonpositive minutes, cap minutes at 60, and award 4 per minute.\n2. Assert reward boundaries · With credits from the worked example, test case BelowZero at -1 minutes expecting 0.";
  const reference =
    prior.reps.find((r) => r.prompt.includes("Write tokens:"))!.answer +
    "\n\n" +
    boundary.reps.find((r) => r.prompt.includes("BelowZero"))!.answer;
  const db = {
    query: async () => ({ rows: [{ prompt: legacy, solution: reference }] }),
  } as unknown as PoolClient;
  const [display] = await history(db, "studio-owner", boundary.id);
  const saved = await getDrill(db, "studio-owner", boundary.id, "example-id");
  assert.equal(display.prompt, saved.prompt);
  assert.ok(saved.prompt.includes(rewardFixture));
  assert.match(saved.prompt, /Write tokens:.*cap minutes at 60/);
  assert.match(saved.prompt, /Test case BelowZero at -1 minutes expecting 0/);
  assert.equal(saved.solution, reference);
  assert.equal(clarifyRewardTestPrompt("other-chunk", legacy), legacy);
  assert.equal(
    clarifyRewardTestPrompt(boundary.id, saved.prompt),
    saved.prompt,
  );

  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };
  process.env.ANTHROPIC_API_KEY = "fake";
  process.env.ANTHROPIC_MODELS = "grader";
  t.after(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });
  global.fetch = async (_, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(JSON.parse(body.messages[0].content).prompt, saved.prompt);
    assert.match(body.system[0].text, /assume it exists as described/);
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            passed: true,
            advice: "Both independent snippets are correct.",
            mistake_type: null,
          }),
        },
      ],
    });
  };
  const result = await gradeSnowball(
    [boundary, prior],
    saved.prompt,
    saved.solution,
    reference,
    "anthropic/grader",
  );
  assert.equal(result.passed, true);
});
