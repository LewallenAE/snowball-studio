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
