import assert from "node:assert/strict";
import test from "node:test";
import { curriculumSteps } from "../src/content/caisson-qualifications";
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
  const subprocess = curriculumSteps[0].subprocess;
  const fixture = {
    prompt: subprocess.gates[0].prompt,
    rubric: subprocess.gates[0].pass_criteria,
  };
  const allowed = subprocess.concepts;
  let prefix = "";
  let extra = false,
    fabricate = false;
  global.fetch = async (_, init) => {
    const request = JSON.parse(String(init?.body));
    const scope = JSON.parse(request.messages[0].content);
    assert.deepEqual(scope.allowed, allowed);
    assert.doesNotMatch(
      JSON.stringify(scope),
      /run_status|pass@k|rollout bundle/i,
    );
    return Response.json({
      content: [
        {
          type: "text",
          text:
            prefix +
            JSON.stringify({
              scope: "in_scope",
              hits: scope.criteria.map(({ id }: { id: string }) => ({
                id,
                quote: fabricate ? "fabricated" : scope.learnerDefense,
              })),
              ...(extra ? { passed: true } : {}),
            }),
        },
      ],
    });
  };
  for (const reasoning of [
    "A verifiable end state is a checkable result. Scope limits the goal, a self-contained task supplies all inputs, and tags identify the task, domain, difficulty and tool.",
    "An observable outcome establishes success. Bound the work and include every dependency locally. Record a stable ID and metadata about domain, challenge and tools.",
  ]) {
    assert.deepEqual(
      await gradeCaissonDefense({ fixture, reasoning, allowed }),
      { inScope: true, hits: fixture.rubric },
    );
  }
  const attempt = () =>
    gradeCaissonDefense({ fixture, reasoning: "sample defense", allowed });
  prefix = "A markdown footer: ";
  await assert.rejects(attempt, /couldn’t grade/);
  prefix = "";
  extra = true;
  await assert.rejects(attempt, /couldn’t grade/);
  extra = false;
  fabricate = true;
  await assert.rejects(attempt, /couldn’t grade/);
});
