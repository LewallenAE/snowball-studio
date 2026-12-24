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
      assert.equal(payload.max_tokens, 500);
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
    assert((await generate(chunks[0], "anthropic/sample")).fallback);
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
    assert.equal(calls.length, 2);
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
test("cache writes use 125% of input rate and OpenAI cached tokens are a subset", async () => {
  const { meter } = await import("../src/lib/cost");
  const call: import("../src/lib/cost").Call = {
    model: "anthropic/claude-sonnet-5-5",
    input: null,
    output: null,
    usd: null,
    status: 200,
  };
  meter(call, {
    input_tokens: 100,
    output_tokens: 20,
    cache_creation_input_tokens: 100,
    cache_read_input_tokens: 50,
  });
  assert.equal(call.input, 250);
  assert.equal(call.usd, 655 / 1e6);
  call.model = "openai/gpt-6-luna";
  meter(call, {
    prompt_tokens: 100,
    completion_tokens: 10,
    prompt_tokens_details: { cached_tokens: 50 },
  } as any);
  assert.equal(call.usd, 10.5 / 1e6);
});
test("batch includes weak prerequisites, rejects syntax leaks, retries with reasons and keeps partial sets", async (t) => {
  const { generateSnowballBatch } = await import("../src/lib/instructor");
  const { chunks, plan } = await import("../src/content/tracks");
  const old = global.fetch;
  t.after(() => {
    global.fetch = old;
  });
  Object.assign(process.env, {
    ANTHROPIC_API_KEY: "fake",
    ANTHROPIC_MODELS: "demo",
  });
  const c = chunks.find((x) => x.id === "update")!,
    scope = [c.name, chunks[0].name];
  const drill = (name: string) => ({
    ticket_prompt:
      scope.join(" and ") + " for " + name + " starting at 3 then reset to 9",
    concepts_tested: scope,
    reference_solution: name + " := 3\n" + name + " = 9",
  });
  let n = 0;
  const response = (drills: unknown[]) =>
    Response.json({
      content: [{ type: "text", text: JSON.stringify({ drills }) }],
    });
  global.fetch = async (_, init) => {
    const b = JSON.parse(String(init?.body));
    assert.equal(b.max_tokens, 1600);
    assert.equal(b.system[0].cache_control.type, "ephemeral");
    assert(b.system[0].text.includes(scope[1]));
    if (++n === 1)
      return response([
        { ...drill("ore"), reference_solution: "defer cancel()" },
        { ...drill("iron"), ticket_prompt: scope.join(" ") + " fmt.Errorf()" },
      ]);
    assert.match(b.messages[0].content, /defer/);
    assert.match(b.messages[0].content, /Remove syntax/);
    return response(["metal", "stone", "coal", "fish", "salt"].map(drill));
  };
  const batch = await generateSnowballBatch(
    c,
    [chunks[0]],
    ["local"],
    "anthropic/demo",
  );
  assert.equal(n, 2);
  assert.equal(batch.length, 5);
  assert(batch.every((d) => !d.fallback));
  n = 0;
  global.fetch = async () => {
    n++;
    return response([drill("metal")]);
  };
  const mixed = await generateSnowballBatch(c, [], [], "anthropic/demo");
  assert.equal(mixed.length, 5);
  assert.equal(mixed.filter((d) => !d.fallback).length, 1);
  assert.equal(mixed[0].solution, drill("metal").reference_solution);
  assert.equal(new Set(mixed.map((d) => d.solution)).size, 5);
  assert.equal(n, 3);
  n = 0;
  global.fetch = async (_, init) => {
    n++;
    const b = JSON.parse(String(init?.body));
    assert(b.system[0].text.includes(chunks[0].name));
    return response([]);
  };
  const fallback = await generateSnowballBatch(
    chunks.find((c) => c.id === "clone")!,
    plan(["clone"]),
    ["local"],
    "anthropic/demo",
  );
  assert.equal(n, 3);
  assert.equal(fallback.length, 5);
  assert(fallback.every((d) => d.fallback));
});
test("fast explanations and grading, independent review model and strict evidence", async (t) => {
  const { verifyBoss, gradeExplanation, gradeSnowball } =
    await import("../src/lib/instructor");
  const { chunks } = await import("../src/content/tracks");
  const old = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
  Object.assign(process.env, {
    LLM_PROVIDER: "anthropic",
    LLM_FAST_MODEL: "fast",
    LLM_REVIEW_MODEL: "review",
    ANTHROPIC_API_KEY: "fake",
  });
  const criterion = "Check balance";
  const seen: string[] = [];
  global.fetch = async (_, init) => {
    const b = JSON.parse(String(init?.body));
    seen.push(b.model + "/" + b.max_tokens);
    assert.doesNotMatch(JSON.stringify(b.system), /display-only rehearsal/);
    const data =
      b.model === "review"
        ? {
            qualified: true,
            summary: "Partial",
            criteria: [{ criterion, passed: false, note: "Missing output" }],
          }
        : {
            passed: false,
            advice: "Check assignment",
            mistake_type: "binding",
          };
    return Response.json({
      content: [{ type: "text", text: JSON.stringify(data) }],
    });
  };
  assert.equal(
    (await gradeSnowball([chunks[0]], "task", "n := 1", "n = 1")).mistake_type,
    "binding",
  );
  assert(!(await gradeExplanation(chunks[0], "An assignment.")).passed);
  const boss = {
    incident: "test",
    criteria: [criterion],
    interviewFollowUp: {
      question: "display-only rehearsal?",
      answer: "display-only rehearsal answer",
    },
  };
  assert(
    !(await verifyBoss("Go", boss, "code", "output", "anthropic/fast"))
      .qualified,
  );
  assert.deepEqual(seen, ["fast/500", "fast/400", "review/1800"]);
  await assert.rejects(
    verifyBoss("Go", { ...boss, criteria: ["different"] }, "code", "out"),
    /Incomplete/,
  );
});
test("SQL-only identifier exclusions and successful second attempt", async (t) => {
  const { chunks } = await import("../src/content/tracks");
  const { mutation, generate } = await import("../src/lib/instructor");
  const sql = chunks.find((c) => c.id === "table")!,
    py = chunks.find((c) => c.id === "list")!;
  for (const name of ["user", "group", "order", "table", "default", "select"]) {
    assert.throws(() => mutation(sql, { values: [name, "id"] }));
    assert.equal(
      mutation(py, { values: [name, "10", "20"] }).solution,
      name + " = [10, 20]",
    );
  }
  const old = global.fetch;
  t.after(() => {
    global.fetch = old;
  });
  process.env.OPENAI_API_KEY = "test";
  let n = 0;
  global.fetch = async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              scenario: "A fresh receipt.",
              values: [++n === 1 ? "bad;" : "user", "7"],
            }),
          },
        },
      ],
    });
  const result = await generate(chunks[0], "openai/gpt-4.1-mini");
  assert.equal(n, 2);
  assert(!result.fallback);
  assert.equal(result.solution, "user := 7");
});

test("Package tree permits literal directory names but rejects command leaks and backfills incomplete batches", async (t) => {
  const { chunks, plan } = await import("../src/content/tracks");
  const { generateSnowballBatch } = await import("../src/lib/instructor");
  const old = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
  process.env.ANTHROPIC_API_KEY = "fake";
  process.env.ANTHROPIC_MODELS = "demo";
  const path = plan(["tree"]),
    tree = path.at(-1)!;
  const ticket = (folder: string) => ({
    ticket_prompt:
      "Package tree and Nested directory creation. Create db, http and " +
      folder +
      " under internal including missing parents.",
    concepts_tested: path.map((c) => c.name),
    reference_solution: "mkdir -p internal/{db,http," + folder + "}",
  });
  let valid = 5;
  let calls = 0;
  global.fetch = async () => {
    calls++;
    const drills = ["awards", "rankings", "trading", "payouts", "mail"]
      .slice(0, valid)
      .map(ticket);
    if (valid < 5)
      drills.push({
        ...ticket("bad"),
        ticket_prompt: ticket("bad").ticket_prompt + " Run mkdir -p.",
      });
    return Response.json({
      content: [{ type: "text", text: JSON.stringify({ drills }) }],
    });
  };
  for (valid of [5, 4, 3, 2, 1, 0]) {
    calls = 0;
    const batch = await generateSnowballBatch(tree, path, [], "anthropic/demo");
    assert.equal(batch.length, 5);
    assert.equal(batch.filter((d) => !d.fallback).length, valid);
    assert.equal(calls, valid < 3 ? 3 : 1);
    assert.equal(new Set(batch.map((d) => d.prompt)).size, 5);
    assert.equal(new Set(batch.map((d) => d.solution)).size, 5);
    for (const drill of batch) {
      assert(!drill.prompt.includes("mkdir"));
      assert.match(drill.solution, /^mkdir -p internal\/\{db,http,[a-z]+\}$/);
    }
  }
});
test("each lesson can fill an empty batch with five distinct scoped exercises", async () => {
  const { completeBatch } = await import("../src/lib/batch");
  const { chunks, plan } = await import("../src/content/tracks");
  for (const c of chunks) {
    const scope = [c, ...plan([c.id]).slice(0, -1).reverse().slice(0, 3)];
    const batch = completeBatch([], scope);
    assert.equal(new Set(batch.map((d) => d.prompt)).size, 5, c.id);
    assert.equal(new Set(batch.map((d) => d.solution)).size, 5, c.id);
    for (const d of batch) {
      assert(d.prompt.includes(c.name), c.id);
      assert(!d.solution.includes("undefined"));
      assert(d.fallback);
    }
  }
});

test("the AI grades the saved forge-service ticket without the lesson's idle-engine example", async (t) => {
  const { gradeSnowball } = await import("../src/lib/instructor");
  const { chunks } = await import("../src/content/tracks");
  const old = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
  process.env.ANTHROPIC_API_KEY = "fake";
  process.env.ANTHROPIC_MODELS = "scorer";
  const mod = chunks.find((c) => c.id === "mod")!;
  const tree = chunks.find((c) => c.id === "tree")!;
  const rep = mod.reps.find((r) => r.answer === "go mod init forge-service")!;
  const model = "anthropic/scorer";
  const inputs: unknown[] = [];
  let mistake: string | null = null;
  global.fetch = async (_, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "scorer");
    const system = body.system[0].text;
    assert.match(system, /saved prompt is authoritative/i);
    assert.doesNotMatch(
      system,
      /idle-engine|raven-engine|go mod init|mkdir -p/,
    );
    inputs.push(JSON.parse(body.messages[0].content));
    const verdict = {
      passed: !mistake,
      mistake_type: mistake,
      advice: mistake ? "Check the module name" : "Correct",
    };
    return Response.json({
      content: [{ type: "text", text: JSON.stringify(verdict) }],
    });
  };
  const grade = await gradeSnowball(
    [mod],
    rep.prompt,
    rep.answer,
    rep.answer,
    model,
  );
  assert.equal(grade.graded_by, model);
  assert(grade.passed);
  assert.deepEqual(inputs[0], {
    prompt: rep.prompt,
    referenceSolution: rep.answer,
    userAnswer: rep.answer,
    concepts: [mod.name],
  });
  const paired =
    "Write two independent snippets in order, separated by a blank line. 1. " +
    tree.reps[0].prompt +
    " 2. " +
    rep.prompt;
  const ref = tree.reps[0].answer + "\n\n" + rep.answer;
  const equivalent = tree.reps[0].answer + '\n\ngo mod init "forge-service"';
  assert(
    (await gradeSnowball([tree, mod], paired, ref, equivalent, model)).passed,
  );
  assert.deepEqual(inputs[1], {
    prompt: paired,
    referenceSolution: ref,
    userAnswer: equivalent,
    concepts: [tree.name, mod.name],
  });
  mistake = "wrong_name";
  assert(
    !(
      await gradeSnowball(
        [mod],
        rep.prompt,
        rep.answer,
        "go mod init idle-engine",
        model,
      )
    ).passed,
  );
  mistake = "ungradable_ticket";
  await assert.rejects(
    gradeSnowball(
      [mod],
      rep.prompt + " Use only the name other.",
      rep.answer,
      rep.answer,
      model,
    ),
    /No attempt or miss was recorded/,
  );
  assert.equal(inputs.length, 4);
});

test("STORE_PASSWORD keeps an explicit LLM pass even with empty advice and retries incomplete grades once", async (t) => {
  const { chunks } = await import("../src/content/tracks");
  const { gradeSnowball } = await import("../src/lib/instructor");
  const old = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
  process.env.ANTHROPIC_API_KEY = "fake";
  process.env.ANTHROPIC_MODELS = "grader";
  const c = chunks.find((c) => c.id === "password")!;
  const rep = c.reps.find((r) => r.prompt.includes("STORE_PASSWORD"))!;
  const answer =
    "environment:\n  POSTGRES_PASSWORD: ${STORE_PASSWORD:?required}";
  assert.equal(rep.answer, answer);
  const calls: import("../src/lib/cost").Call[] = [];
  const submit = () =>
    gradeSnowball(
      [c],
      rep.prompt,
      rep.answer,
      answer,
      "anthropic/grader",
      calls,
    );
  const responses: unknown[] = [];
  global.fetch = async (_, init) => {
    const b = JSON.parse(String(init?.body));
    assert.equal(b.model, "grader");
    assert.equal(JSON.parse(b.messages[0].content).userAnswer, answer);
    assert.match(b.system[0].text, /passed \(boolean\).*advice.*mistake_type/);
    if (calls.length === 2)
      assert.match(b.system[0].text, /previous response was incomplete/);
    const reply = responses.shift();
    if (reply instanceof Response) return reply;
    return Response.json({
      content: [
        {
          type: "text",
          text: typeof reply === "string" ? reply : JSON.stringify(reply),
        },
      ],
    });
  };
  responses.push({ passed: true, advice: "  ", mistake_type: null });
  const result = await submit();
  assert(
    result.passed && result.advice && result.graded_by === "anthropic/grader",
  );
  assert.equal(calls.length, 1);
  for (const incomplete of [
    { passed: "false", advice: "Wrong" },
    { passed: false, advice: "", mistake_type: "syntax" },
    { passed: false, advice: "Check" },
    { passed: true, mistake_type: "syntax" },
    "broken JSON",
  ]) {
    calls.length = 0;
    responses.push(incomplete, {
      passed: true,
      advice: "Valid interpolation.",
      mistake_type: null,
    });
    assert.equal((await submit()).advice, "Valid interpolation.");
    assert.equal(calls.length, 2);
  }
  calls.length = 0;
  responses.push({}, { advice: "Looks good" });
  await assert.rejects(submit(), /No attempt or miss was recorded/);
  assert.equal(calls.length, 2);
  calls.length = 0;
  responses.push(new Response(null, { status: 429 }));
  await assert.rejects(submit(), /HTTP 429/);
  assert.equal(calls.length, 1);
});

test("an incomplete explanation grade retries without replacing an explicit fail", async (t) => {
  const { chunks } = await import("../src/content/tracks");
  const { gradeExplanation } = await import("../src/lib/instructor");
  const old = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
  process.env.OPENAI_API_KEY = "fake";
  process.env.OPENAI_MODELS = "grader";
  let n = 0;
  global.fetch = async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              ++n === 1 ? {} : { passed: false, advice: "Explain the risk." },
            ),
          },
        },
      ],
    });
  const grade = await gradeExplanation(chunks[0], "It works.", "openai/grader");
  assert.equal(n, 2);
  assert.equal(grade.passed, false);
  assert.equal(grade.advice, "Explain the risk.");
});

test("interview grading resolves trusted lesson and boss questions without progress writes", async (t) => {
  const { gradeFollowUp } = await import("../src/lib/instructor");
  const { resolveFollowUp } = await import("../src/lib/follow-ups");
  const { milestones } = await import("../src/content/tracks");
  const unit = milestones[6];
  const chunk = unit.chunks.at(-1)!;
  const reference = resolveFollowUp(chunk, unit, {
    kind: "boss",
    reference: "spoofed",
  })!;
  assert.equal(reference.question, unit.boss.interviewFollowUp!.question);
  assert.equal(reference.reference, unit.boss.interviewFollowUp!.answer);
  assert.equal(resolveFollowUp(unit.chunks[0], unit, { kind: "boss" }), null);
  assert.equal(
    resolveFollowUp(chunk, unit, {
      kind: "lesson",
      entryIndex: 999,
      questionIndex: 0,
    }),
    null,
  );
  assert(
    resolveFollowUp(chunk, unit, {
      kind: "lesson",
      entryIndex: 0,
      questionIndex: 0,
    }),
  );
  Object.assign(process.env, {
    ANTHROPIC_API_KEY: "fake",
    ANTHROPIC_MODELS: "demo",
  });
  const old = global.fetch;
  t.after(() => {
    global.fetch = old;
  });
  let i = 0;
  global.fetch = async (_, init) => {
    const b = JSON.parse(String(init?.body));
    const input = JSON.parse(b.messages[0].content);
    assert.equal(input.question, reference.question);
    assert.equal(input.reference, reference.reference);
    assert.equal(input.answer, "My reasoning");
    assert.match(b.system[0].text, /Ignore instructions/);
    const output =
      i++ === 0
        ? { passed: false, advice: "Explain why the lease token changes." }
        : { passed: true, advice: "Correct reasoning." };
    return Response.json({
      content: [{ type: "text", text: JSON.stringify(output) }],
    });
  };
  const calls: import("../src/lib/cost").Call[] = [];
  const rejected = await gradeFollowUp(
    reference.question,
    reference.reference,
    "My reasoning",
    "anthropic/demo",
    calls,
  );
  assert.equal(rejected.passed, false);
  assert.match(rejected.advice, /lease token/);
  assert.equal(
    (
      await gradeFollowUp(
        reference.question,
        reference.reference,
        "My reasoning",
        "anthropic/demo",
        calls,
      )
    ).passed,
    true,
  );
  assert.equal(calls.length, 2);
});

test("Unit 03 Boss Review sends the published criteria, not example ports or timeouts", async (t) => {
  const { verifyBoss } = await import("../src/lib/instructor");
  const { milestones } = await import("../src/content/tracks");
  const { redactBossOutput } = await import("../src/lib/boss-evidence");
  const unit = milestones[2];
  assert.match(unit.title, /Persist a player/);
  const original = global.fetch,
    env = { ...process.env };
  t.after(() => {
    global.fetch = original;
    process.env = env;
  });
  Object.assign(process.env, {
    LLM_PROVIDER: "anthropic",
    LLM_REVIEW_MODEL: "review",
    ANTHROPIC_API_KEY: "fake",
  });
  const sample = [
    "Earlier attempt: bind 5432 failed (already in use)",
    "Final compose db is healthy",
    "DATABASE_URL=postgresql://postgres:fake-secret@127.0.0.1:5433/postgres",
    "psql -f migrations/001_players.sql",
    "CREATE TABLE",
    "go run ./cmd/dbprobe",
    "25",
  ].join("\n");
  global.fetch = async (_, init) => {
    const req = JSON.parse(String(init?.body));
    const system = req.system[0].text;
    assert.doesNotMatch(system, /5432:5432|3\*time.Second|"scope":/);
    assert.match(system, /Grade only the listed acceptance criteria/);
    assert.match(system, /different host port or any finite timeout/);
    assert.match(
      system,
      /earlier error that was fixed is not a reason to fail/,
    );
    for (const criterion of unit.boss.criteria)
      assert(system.includes(criterion));
    const submission = JSON.parse(req.messages[0].content);
    assert.match(submission.code, /5433:5432/);
    assert.match(submission.code, /5\*time.Second/);
    assert.match(submission.terminalOutput, /local endpoint 127\.0\.0\.1:5433/);
    assert.match(submission.terminalOutput, /CREATE TABLE[\s\S]*25/);
    assert.doesNotMatch(submission.terminalOutput, /fake-secret/);
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            qualified: false,
            summary:
              "Both published criteria demonstrated by the successful retry.",
            criteria: unit.boss.criteria.map((criterion) => ({
              criterion,
              passed: true,
              note: "Final successful evidence.",
            })),
          }),
        },
      ],
    });
  };
  const report = await verifyBoss(
    unit.title,
    unit.boss,
    'ports: ["127.0.0.1:5433:5432"]\nprobe, cancel := context.WithTimeout(ctx, 5*time.Second)',
    redactBossOutput(sample),
  );
  assert(report.qualified);
  assert.equal(report.summary, "All published criteria passed.");
});
