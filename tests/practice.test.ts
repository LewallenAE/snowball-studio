import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { readFileSync } from "node:fs";
import { chunks } from "../src/content/tracks";
import { history, submit, save } from "../src/lib/practice";
import { mutation, generate } from "../src/lib/instructor";
import { POST } from "../src/app/api/practice/route";
test("owner-only access fails closed", async () => {
  delete process.env.STUDIO_ACCESS_TOKEN;
  assert.equal((await POST(new Request("https://example.org"))).status, 503);
  process.env.STUDIO_ACCESS_TOKEN = "x".repeat(32);
  assert.equal((await POST(new Request("https://example.org"))).status, 401);
});
test("model output cannot introduce executable syntax", () => {
  for (const c of chunks) {
    assert.equal(
      mutation(c, {
        scenario: "A workspace needs a new report.",
        values: c.pattern.cases[1],
      }).solution,
      c.reps[0].answer,
    );
    assert.throws(() =>
      mutation(c, {
        scenario: "A workspace needs a new report.",
        values: c.pattern.cases[1].map(() => ";DROP TABLE x"),
      }),
    );
  }
});
test("generate with stub provider, save, retry and retain evidence", async () => {
  const pg = new PGlite();
  const original = global.fetch;
  try {
    const db = pg as unknown as PoolClient;
    for (const f of ["001", "002", "002"])
      await pg.exec(readFileSync("db/" + f + ".sql", "utf8"));
    await pg.exec(
      "create role trainee; grant usage on schema studio to trainee;grant select,insert,update on all tables in schema studio to trainee;set role trainee;set studio.uid='studio-owner'",
    );
    process.env.LLM_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "dummy";
    global.fetch = async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                scenario: "A game tracks ore.",
                values: ["silver", "7"],
              }),
            },
          },
        ],
      });
    const drill = await generate(chunks[0]);
    await save(db, "local", drill);
    const [item] = await history(db, "local");
    assert(!("solution" in item));
    assert.equal(
      (await submit(db, "local", item.id, "silver = 7")).passed,
      false,
    );
    assert.equal(
      (await submit(db, "local", item.id, "silver := 7")).passed,
      true,
    );
    assert.equal((await history(db, "local"))[0].passed, true);
    assert.equal(
      (await pg.query("select * from studio.recommendations")).rows.length,
      1,
    );
    await pg.exec("set studio.uid='someone-else'");
    assert.equal((await history(db, "local")).length, 0);
  } finally {
    global.fetch = original;
    await pg.close();
  }
});
