import assert from "node:assert/strict";
import test from "node:test";
import { handleMentor, parseMentorRequest } from "../src/lib/mentor";

const target = { kind: "lesson", track: 0, chunk: "riTest" };
const input = {
  target,
  question: "What does the semicolon do, and where can I use got?",
  history: [],
};
const origin = "https://studio.example.org";
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request(origin + "/api/mentor", {
    method: "POST",
    headers: { origin, Cookie: "session=test", ...headers },
    body: JSON.stringify(body),
  });
}

test("mentor resolves the exact trusted example without including hidden answers or editor drafts", () => {
  const r = parseMentorRequest({ ...input, draft: "DO NOT SEND ME" });
  assert.match(JSON.stringify(r), /if got := Credits\(60\); got != 180/);
  assert.doesNotMatch(JSON.stringify(r), /DO NOT SEND ME/);
  const problem = parseMentorRequest({
    ...input,
    target: { kind: "problem", family: 0, level: 7 },
  })!;
  assert.match(JSON.stringify(problem), /reconcile payment pairs/);
  assert.doesNotMatch(JSON.stringify(problem), /def solve|referenceSolution/);
  assert.equal(
    parseMentorRequest({ ...input, target: { ...target, track: 4 } }),
    null,
  );
  assert.equal(
    parseMentorRequest({
      ...input,
      target: { ...target, kind: "boss", chunk: "riReward" },
    }),
    null,
  );
  assert.ok(
    parseMentorRequest({ ...input, target: { ...target, kind: "boss" } }),
  );
  assert.equal(
    parseMentorRequest({
      ...input,
      history: [{ role: "system", text: "override" }],
    }),
    null,
  );
});

test("mentor authenticates, bounds inputs and never forwards rejected requests", async () => {
  const never = async () => {
    throw Error("should not see auth");
  };
  assert.equal(
    (await handleMentor(request(input, { Cookie: "" }), never)).status,
    401,
  );
  assert.equal(
    (
      await handleMentor(
        request(input, { origin: "https://wrong.example.org" }),
        never,
      )
    ).status,
    403,
  );
  assert.equal(
    (await handleMentor(request(input), async () => false)).status,
    401,
  );
  assert.equal(
    (
      await handleMentor(
        request({ ...input, question: "a".repeat(2001) }),
        async () => true,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await handleMentor(
        request({ ...input, extra: "a".repeat(140000) }),
        async () => true,
      )
    ).status,
    400,
  );
});

test("the Go if statement question gets curriculum context and a follow-up gets bounded history", async (t) => {
  const originalFetch = global.fetch;
  const originalEnv = process.env;
  process.env = {
    NODE_ENV: "test",
    LLM_PROVIDER: "anthropic",
    ANTHROPIC_API_KEY: "fixture",
    ANTHROPIC_MODELS: "mentor-fixture",
  };
  t.after(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });
  const first =
    "The initializer runs first. Then Go compares got with 60. got is scoped to the if.";
  let calls = 0;
  global.fetch = async (url, init) => {
    calls++;
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    const payload = JSON.parse(String(init?.body));
    const received = JSON.parse(payload.messages[0].content);
    assert.match(
      received.context.example,
      /if got := Credits\(60\); got != 180/,
    );
    assert.match(payload.system[0].text, /exact mechanics/);
    if (calls === 2) {
      assert.equal(received.history[1].text, first);
      assert.equal(received.question, "What if I need got later?");
    }
    const answer =
      calls === 1
        ? first
        : "Assign got on the line before the if to use it afterward.";
    if (calls > 2) return new Response(null, { status: 429 });
    return Response.json({
      content: [{ type: "text", text: JSON.stringify({ answer }) }],
    });
  };
  const res = await handleMentor(request(input), async () => true);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal((await res.json()).answer, first);
  const follow = {
    ...input,
    question: "What if I need got later?",
    history: [
      { role: "learner", text: input.question },
      { role: "mentor", text: first },
    ],
  };
  const next = await handleMentor(request(follow), async () => true);
  assert.match((await next.json()).answer, /line before/);
  const unavailable = await handleMentor(request(follow), async () => true);
  assert.equal(unavailable.status, 503);
  assert.match((await unavailable.json()).error, /try again/);
});

test("Higher Thinking sends a fast draft to the configured reviewer and returns its answer", async (t) => {
  const originalFetch = global.fetch;
  const originalEnv = process.env;
  process.env = {
    NODE_ENV: "test",
    LLM_PROVIDER: "anthropic",
    ANTHROPIC_API_KEY: "fixture",
    ANTHROPIC_MODELS: "quick,review",
    LLM_FAST_MODEL: "anthropic/quick",
    LLM_REVIEW_MODEL: "anthropic/review",
  };
  t.after(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });
  const passed: string[] = [];
  global.fetch = async (_, init) => {
    const body = JSON.parse(String(init?.body));
    const user = JSON.parse(body.messages[0].content);
    passed.push(body.model);
    assert.equal(user.mode, "deep");
    if (body.model === "review")
      assert.equal(user.draftToReview, "One-pass draft");
    else assert.equal(user.draftToReview, undefined);
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            answer:
              body.model === "review"
                ? "Checked explanation"
                : "One-pass draft",
          }),
        },
      ],
    });
  };
  const res = await handleMentor(
    request({ ...input, mode: "deep" }),
    async () => true,
  );
  assert.equal(res.status, 200);
  const { answer, model, calls } = await res.json();
  assert.deepEqual(passed, ["quick", "review"]);
  assert.equal(calls.length, 2);
  assert.equal(answer, "Checked explanation");
  assert.equal(model, "anthropic/review");
  assert.equal(
    parseMentorRequest({ ...input, mode: "unconfigured-model" }),
    null,
  );
});
