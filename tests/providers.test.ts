import test from "node:test";
import assert from "node:assert/strict";
import { ask } from "../src/lib/instructor";
import { profiles, profile } from "../src/lib/providers";
test("model selection keeps endpoint credentials separate", async () => {
  Object.assign(process.env, {
    LLM_PROVIDER: "compatible",
    LLM_BASE_URL: "https://example.org/v1/",
    LLM_API_KEY: "custom-key",
    LLM_MODELS: "org/a,b",
    OPENAI_API_KEY: "native-key",
    GEMINI_API_KEY: "g",
    GEMINI_MODELS: "gem",
    ANTHROPIC_API_KEY: "a",
    ANTHROPIC_MODELS: "ant",
  });
  assert.equal(profile().model, "org/a");
  assert.equal(profile("openai/gpt-4.1-mini").key, "native-key");
  assert.throws(() => profile("unknown"));
  const old = global.fetch;
  try {
    global.fetch = async (url, init) => {
      assert.equal(url, "https://example.org/v1/chat/completions");
      assert.equal(
        new Headers(init?.headers).get("authorization"),
        "Bearer custom-key",
      );
      assert.equal(JSON.parse(String(init?.body)).model, "b");
      assert.equal(init?.redirect, "error");
      return Response.json({
        choices: [{ message: { content: '{"ok":true}' } }],
      });
    };
    assert.equal((await ask("test", "compatible/b")).data.ok, true);
    process.env.LLM_BASE_URL = "http://example.org";
    assert(!profiles().some((p) => p.provider === "compatible"));
  } finally {
    global.fetch = old;
  }
});
test("Claude reads split text after thinking and retries truncation once", async () => {
  const { generate } = await import("../src/lib/instructor");
  const { chunks } = await import("../src/content/tracks");
  const old = global.fetch;
  process.env.ANTHROPIC_API_KEY = "test";
  process.env.ANTHROPIC_MODELS = "sample";
  let calls = 0;
  try {
    global.fetch = async (_, init) => {
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.output_config.format.type, "json_schema");
      if (++calls === 1)
        return Response.json({
          stop_reason: "max_tokens",
          content: [{ type: "thinking" }],
        });
      assert.equal(payload.max_tokens, 4096);
      return Response.json({
        stop_reason: "end_turn",
        content: [
          { type: "thinking", thinking: "ignore" },
          {
            type: "text",
            text: 'Here is the drill.\n{"scenario":"A game tracks silver.",',
          },
          { type: "text", text: '"values":["silver","7"]}' },
        ],
      });
    };
    assert.equal(
      (await generate(chunks[0], "anthropic/sample")).solution,
      "silver := 7",
    );
    assert.equal(calls, 2);
    calls = 0;
    global.fetch = async () => {
      calls++;
      return Response.json({
        content: [{ type: "text", text: '{"scenario":' }],
      });
    };
    await assert.rejects(
      generate(chunks[0], "anthropic/sample"),
      /JSON object/,
    );
    assert.equal(calls, 2);
  } finally {
    global.fetch = old;
  }
});
test("scope checks keep validated slots even with overlapping prose and reject injected code", async () => {
  const { generate, mutation } = await import("../src/lib/instructor");
  const { chunks } = await import("../src/content/tracks");
  const c = chunks.find((c) => c.id === "dirs")!;
  const drill = mutation(c, {
    scenario: "The internal store needs a folder.",
    values: ["ledger"],
  });
  assert.equal(drill.solution, "mkdir -p internal/ledger");
  assert(!drill.prompt.includes("internal store"));
  const old = global.fetch;
  process.env.ANTHROPIC_API_KEY = "test";
  process.env.ANTHROPIC_MODELS = "claude-haiku-5-5";
  const calls: import("../src/lib/cost").Call[] = [];
  try {
    global.fetch = async () =>
      Response.json({
        usage: { input_tokens: 100, output_tokens: 30 },
        content: [
          {
            type: "text",
            text: JSON.stringify({
              scenario: "Unsafe value",
              values: ["bad; rm"],
            }),
          },
        ],
      });
    const d = await generate(c, "anthropic/claude-haiku-5-5", calls);
    assert(d.fallback);
    assert(c.reps.some((r) => r.answer === d.solution));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].usd, 0.000025);
  } finally {
    global.fetch = old;
  }
});
test("cost reports price known usage and leave unknown rates unpriced", async () => {
  const { meter } = await import("../src/lib/cost");
  const call: import("../src/lib/cost").Call = {
    model: "anthropic/claude-sonnet-5-5",
    input: null,
    output: null,
    status: 200,
    usd: null,
  };
  meter(call, {
    input_tokens: 1000,
    output_tokens: 200,
    cache_read_input_tokens: 100,
  });
  assert.equal(call.usd, 0.00401);
  const custom = { ...call, model: "compatible/custom", usd: null };
  meter(custom, { prompt_tokens: 123, completion_tokens: 32 });
  assert.equal(custom.usd, null);
  assert.equal(custom.input, 123);
});
