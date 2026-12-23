import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { chunks, express, plan, tracks } from "../src/content/tracks";
import {
  grade,
  lex,
  leaks,
  validateGeneration,
} from "../src/lib/leak-validator";
test("all prerequisites exist and precede their consumers", () => {
  assert.equal(new Set(chunks.map((c) => c.name)).size, chunks.length);
  assert.equal(plan(chunks.map((c) => c.id)).length, chunks.length);
  for (const path of [chunks, express])
    for (const [i, c] of path.entries()) {
      for (const d of c.requires)
        assert(
          path.slice(0, i).some((p) => p.id === d),
          c.id + " needs " + d,
        );
      assert(
        c.tokens.length >= 2 && c.interview.trim() && c.failureMode.trim(),
        c.id,
      );
      for (const t of c.tokens)
        assert(
          /\w/.test(t.token) &&
            t.why.trim() &&
            t.role.trim() &&
            !/^(Symbol|Name or keyword)$/.test(t.role),
        );
      assert.equal(new Set(c.reps.map((r) => r.answer)).size, 2);
      assert.equal(c.reps.length, 2);
      for (const r of c.reps) {
        assert(!r.prompt.includes("@"));
        assert(grade(r.answer, r.answer).passed);
        assert(!grade(r.answer + " extra", r.answer).passed);
      }
    }
  console.log(chunks.length, "concepts", express.length, "express");
});
test("reject cyclic or missing content", () => {
  assert.throws(() => plan(["unknown"]));
  assert.throws(() => plan(["local"], [{ ...chunks[0], requires: ["local"] }]));
});
test("locked syntax and imports", () => {
  for (const s of [
    "defer cancel()",
    "go func() {}",
    'fmt.Errorf("x")',
    "heapq",
    "asyncio",
    "gold := 4 + 1",
  ])
    assert(leaks(s, [chunks[0]]).length);
  assert.deepEqual(leaks("ore := 8", [chunks[0]], ["ore"]), []);
  assert(!grade("ore := 8", "gold := 8").passed);
});
test("retry twice then fail closed", async () => {
  let calls = 0;
  await assert.rejects(
    validateGeneration([chunks[0]], [], async () => {
      calls++;
      return {
        ticket_prompt: chunks[0].name,
        concepts_tested: [chunks[0].name],
        reference_solution: "defer",
      };
    }),
  );
  assert.equal(calls, 3);
});
test("real PostgreSQL joins, schema and per-student history", async () => {
  const db = new PGlite();
  try {
    const sql = tracks[1].units[0].chunks;
    await db.exec(
      sql[1].syntax +
        " CREATE TABLE items (owner integer);" +
        sql[2].syntax +
        " INSERT INTO players VALUES (9); INSERT INTO items VALUES (7);",
    );
    assert.equal((await db.query(sql[5].syntax)).rows.length, 1);
    assert.equal((await db.query(sql[6].syntax)).rows.length, 2);
    await db.exec(readFileSync("db/001.sql", "utf8"));
    await db.exec(`create role learner; grant usage on schema studio to learner; grant select,insert on all tables in schema studio to learner;set role learner;set studio.uid='a';
 with d as (insert into studio.deficiencies(user_id,chunk_id,mistake_type,severity) values ('a','nested','row','moderate') returning id),
 a as (insert into studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback) values ('a','nested','practice','p','a',false,'{}') returning id),
 r as (insert into studio.recommendations(user_id,deficiency_id,attempt_id,advice,evidence) select 'a',d.id,a.id,'Repeat row indexing','{}' from d,a returning id)
 insert into studio.remediation_events(user_id,recommendation_id,action) select 'a',id,'continue' from r;`);
    const query =
      "select advice from studio.recommendations r join studio.remediation_events e on r.id=e.recommendation_id";
    assert.equal((await db.query(query)).rows.length, 1);
    await db.exec("set studio.uid='b'");
    assert.equal((await db.query(query)).rows.length, 0);
    await assert.rejects(
      db.exec("insert into studio.progress(user_id,chunk_id) values('a','x')"),
      /row-level security/,
    );
  } finally {
    await db.close();
  }
});
test("Express is a short independent build path and Go Backend stays complete", async () => {
  const { modules, milestones } = await import("../src/content/tracks");
  assert.equal(modules.length, 7);
  assert.equal(milestones.length, 7);
  assert.equal(express.length, 32);
  assert(!milestones[0].boss.interviewFollowUp);
  for (const u of milestones.slice(5)) {
    assert(u.boss.interviewFollowUp?.question.endsWith("?"));
    assert(u.boss.interviewFollowUp?.answer.trim());
  }
  const backend = modules.find((m) => m.title === "Go Backend")!;
  assert.equal(backend.units.length, 8);
  assert.equal(backend.units.flatMap((u) => u.chunks).length, 96);
  assert(milestones[3].boss.interviewFollowUp?.question.endsWith("?"));
  assert.equal(new Set(chunks.map((c) => c.id)).size, chunks.length);
  assert(
    !express.some((c) =>
      ["worker", "fence", "bulk", "bench", "pageQuery"].includes(c.id),
    ),
  );
  assert.deepEqual(
    plan(
      express.map((c) => c.id),
      express,
    ),
    express,
  );
  for (const u of milestones) {
    assert(u.boss.incident.startsWith("Build ticket:"));
    assert(u.chunks.at(-1)?.id.startsWith("ri"));
  }
  for (const u of modules.flatMap((m) => m.units)) {
    assert(
      u.chunks.length && u.boss.incident && u.boss.criteria.length >= 2,
      u.title,
    );
    for (const c of u.chunks) {
      assert.equal(c.pattern.cases.length, 3);
      for (const token of c.tokens)
        assert(c.syntax.includes(token.token), c.id);
      assert.equal(
        new Set([c.syntax, ...c.reps.map((r) => r.answer)]).size,
        3,
        c.id,
      );
      assert(!/undefined|@\d(?!\d)/.test(c.syntax), c.id);
    }
  }
});
test("execute bound PostgreSQL locks, duplicate suppression, lease claim and keyset pages", async () => {
  const pg = new PGlite();
  const sql = (id: string) => chunks.find((c) => c.id === id)!.syntax;
  try {
    await pg.exec(sql("identitySQL") + sql("required") + sql("check"));
    await pg.query(sql("returning"), [7]);
    await assert.rejects(pg.query(sql("returning"), [-1]));
    await pg.exec(
      "create table ledger (request_key text not null);" +
        sql("foreign") +
        sql("unique") +
        "begin;",
    );
    assert.equal((await pg.query(sql("rowlock"), [1])).rows.length, 1);
    await pg.query(sql("ignore"), [1, "claim"]);
    await pg.query(sql("ignore"), [1, "claim"]);
    await pg.exec(
      "commit;create table jobs(id bigint primary key,locked_until timestamptz); insert into jobs values(1,null);begin;",
    );
    assert.equal((await pg.query("select * from ledger")).rows.length, 1);
    assert.equal((await pg.query(sql("skip"))).rows.length, 1);
    await pg.query(sql("renew"), [1]);
    assert.equal((await pg.query(sql("skip"))).rows.length, 0);
    await pg.exec(
      "commit;create table events(id int primary key,created_at int not null);insert into events values(1,5),(2,5),(3,5);" +
        sql("indexSQL"),
    );
    assert.deepEqual((await pg.query(sql("cursor"), [5, 3])).rows, [
      { created_at: 5, id: 2 },
      { created_at: 5, id: 1 },
    ]);
    assert((await pg.query(sql("explain"))).rows.length);
  } finally {
    await pg.close();
  }
});
