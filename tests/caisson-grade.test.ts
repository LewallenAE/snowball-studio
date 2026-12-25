import assert from "node:assert/strict";
import test from "node:test";
import { caissonPilots } from "../src/content/caisson-qualifications";
import { gradeCaissonDefense } from "../src/lib/caisson-grade";

test("structured defense accepts grounded paraphrases, refuses fabricated evidence, and never accepts model-supplied state", async (t) => {
  const env = process.env;
  const fetch = global.fetch;
  process.env = {
    NODE_ENV: "test",
    LLM_PROVIDER: "anthropic",
    ANTHROPIC_API_KEY: "test-fixture",
    ANTHROPIC_MODELS: "test-model",
  };
  t.after(() => {
    process.env = env;
    global.fetch = fetch;
  });
  const fixture = caissonPilots.Q01.qualify[0];
  const reasoning =
    "It terminated with status seven, so that matching count isn't a completed report under this contract.";
  const allowed = ["Subprocess Execution & Verdict Taxonomy"];
  let fabricate = false;
  global.fetch = async (_, init) => {
    const request = JSON.parse(String(init?.body));
    const scope = JSON.parse(request.messages[0].content);
    assert.deepEqual(scope.allowed, allowed);
    assert.equal(scope.learnerDefense, reasoning);
    assert.doesNotMatch(JSON.stringify(scope), /Docker|GRPO|Q02/);
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            scope: "in_scope",
            hits: [
              {
                id: "observation",
                quote: fabricate
                  ? "impossible fabricated quote"
                  : "terminated with status seven",
              },
              {
                id: "verdict_boundary",
                quote: "matching count isn't a completed report",
              },
            ],
            reply: "Future lesson content",
            passed: true,
            next_stage: "carry",
          }),
        },
      ],
    });
  };
  assert.deepEqual(await gradeCaissonDefense({ fixture, reasoning, allowed }), {
    inScope: true,
    hits: ["observation", "verdict_boundary"],
  });
  fabricate = true;
  await assert.rejects(
    gradeCaissonDefense({ fixture, reasoning, allowed }),
    /couldn’t grade/,
  );
});
