import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { express } from "../src/content/tracks";
import { generateSnowballBatch, gradeSnowball } from "../src/lib/instructor";
import { getDrill, history, save, submitGraded } from "../src/lib/practice";

const target = express.find((c) => c.id === "riPlayerLoad")!;
const schema = express.find((c) => c.id === "riPlayerSchema")!;
const legacy =
  "Write two independent snippets in order, separated by a blank line.\n" +
  "1. Define a player record · Create heroes with a bigint primary key and required nonnegative gold.\n" +
  "2. Insert and read with bound parameters · Inside a function returning error, insert id and initial into miners, then read the stored gold into a local int64.";
const extract = (source: string) => ({
  ddl: source.split("\n\n")[0],
  insert: /"(INSERT INTO [^"]+)"/.exec(source)![1],
  select: /"(SELECT gold FROM [^"]+)"/.exec(source)![1],
});

test("player practice generates five coherent schema/write/read tickets without an LLM", async () => {
  const batch = await generateSnowballBatch(target, [], []);
  assert.equal(new Set(batch.map((d) => d.prompt)).size, 5);
  assert.equal(new Set(batch.map((d) => d.solution)).size, 5);
  const pg = new PGlite();
  try {
    for (const d of batch) {
      assert.equal(d.model, "curriculum");
      const { ddl, insert, select } = extract(d.solution);
      const table = /CREATE TABLE ([a-z]+)/.exec(ddl)![1];
      assert.ok(d.prompt.includes("same table, " + table));
      assert.ok(d.prompt.includes("into " + table + ","));
      await pg.exec(ddl + ";");
      await pg.query(insert, [7, 23]);
      const { rows } = await pg.query<{ gold: string }>(select, [7]);
      assert.equal(String(rows[0].gold), "23");
      await assert.rejects(
        pg.query(insert, [8, -1]),
        /violates check constraint/,
      );
    }
  } finally {
    await pg.close();
  }
});

test("the saved heroes/miners ticket uses heroes for display, grading and retries without losing the draft", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const db = pg as unknown as PoolClient;
  for (const file of ["001", "002"])
    await pg.exec(readFileSync("db/" + file + ".sql", "utf8"));
  await pg.exec("set studio.uid='studio-owner'");
  const submitted = [
    "CREATE TABLE heroes (id bigint PRIMARY KEY, gold bigint NOT NULL CHECK (gold >= 0));",
    "",
    'tag, err := pool.Exec(ctx, "INSERT INTO heroes (id, gold) VALUES ($1, $2)", id, initial)',
    "if err != nil { return err }",
    "_ = tag",
    "var gold int64",
    'return pool.QueryRow(ctx, "SELECT gold FROM heroes WHERE id = $1", id).Scan(&gold)',
  ].join("\n");
  await save(db, "studio-owner", target.id, {
    prompt: legacy,
    solution: submitted.replace(/(INSERT INTO |FROM )heroes/g, "$1miners"),
    model: "curriculum",
  });
  const initial = (
    await pg.query<{ id: string }>("select id from studio.drills")
  ).rows[0];
  // Seed a real old verdict, before the server applied a ticket revision.
  await pg.query(
    "insert into studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback) values('studio-owner',$1,'generated',$2,$3,false,$4)",
    [
      target.id,
      legacy,
      submitted,
      JSON.stringify({ drill: initial.id, advice: "Use miners." }),
    ],
  );
  const [shown] = await history(db, "studio-owner", target.id);
  const gradeable = await getDrill(db, "studio-owner", target.id, initial.id);
  assert.equal(shown.id, initial.id);
  assert.equal(shown.prompt, gradeable.prompt);
  assert.equal(shown.passed, null);
  assert.equal(shown.feedback, null);
  assert.equal(shown.answer, submitted);
  assert.equal(gradeable.solution, submitted);
  assert.doesNotMatch(gradeable.prompt, /miners/);

  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };
  process.env.ANTHROPIC_API_KEY = "fixture";
  process.env.ANTHROPIC_MODELS = "grader";
  t.after(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });
  global.fetch = async (_, init) => {
    const body = JSON.parse(String(init?.body));
    assert.match(body.system[0].text, /same SQL table/);
    const payload = JSON.parse(body.messages[0].content);
    assert.equal(payload.prompt, shown.prompt);
    assert.equal(payload.referenceSolution, submitted);
    assert.equal(payload.userAnswer, submitted);
    return Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            passed: true,
            advice: "Same table throughout.",
            mistake_type: null,
          }),
        },
      ],
    });
  };
  const result = await gradeSnowball(
    [target, schema],
    gradeable.prompt,
    gradeable.solution,
    submitted,
    "anthropic/grader",
  );
  assert.equal(result.passed, true);
  await submitGraded(
    db,
    "studio-owner",
    target.id,
    initial.id,
    submitted,
    result,
  );
  assert.equal((await history(db, "studio-owner", target.id))[0].passed, true);
});
