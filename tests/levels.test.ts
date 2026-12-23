import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { modules } from "../src/content/tracks";
import { learningLevels } from "../src/lib/levels";
import { chunkState, lockIn, recordBoss } from "../src/lib/practice";

function complete(...ids: number[]) {
  const units = modules
    .filter((m) => ids.includes(m.id))
    .flatMap((m) => m.units);
  return {
    locked: units.flatMap((u) => u.chunks.map((c) => c.id)),
    qualifiedBosses: units.map((u) => u.title),
  };
}

test("levels count locks and distinct boss qualifications, not visits", () => {
  const units = modules.flatMap((m) => m.units);
  assert.equal(new Set(units.map((u) => u.title)).size, units.length);
  const empty = learningLevels(modules, complete());
  assert(empty.bars.every((bar) => bar.done === 0 && !bar.complete));
  assert.deepEqual(empty.badges, []);
  const express = complete(0);
  express.locked.push(express.locked[0], "old-lesson");
  const last = express.qualifiedBosses.pop()!;
  express.qualifiedBosses.push("old-boss", express.qualifiedBosses[0]);
  const bar = learningLevels(modules, express).bars[0];
  assert.equal(bar.done, bar.total - 1);
  assert.equal(bar.complete, false);
  express.qualifiedBosses.push(last);
  assert(learningLevels(modules, express).bars[0].complete);
  assert.equal(learningLevels(modules, express).badges.length, 1);
});

test("Python and Go paths earn distinct competency milestones in any order", () => {
  const names = (...ids: number[]) =>
    learningLevels(modules, complete(...ids)).milestones.map((m) => m.title);
  assert.deepEqual(names(0, 4), [
    "Go Backend Sprint Complete",
    "Backend Interview Toolkit",
  ]);
  assert.deepEqual(names(3, 0), [
    "Go Backend Sprint Complete",
    "Go Backend Portfolio Ready",
  ]);
  assert(!names(0, 3, 4).includes("Motherfucking Wizard"));
  assert(names(...modules.map((m) => m.id)).includes("Motherfucking Wizard"));
});

test("practice state restores qualified bosses without leaking another learner's work", async () => {
  const pg = new PGlite();
  try {
    for (const f of ["001", "002"])
      await pg.exec(readFileSync("db/" + f + ".sql", "utf8"));
    await pg.exec(
      "create role trainee; grant usage on schema studio to trainee; grant select,insert,update on all tables in schema studio to trainee; set role trainee; set studio.uid='other-learner'",
    );
    await pg.query(
      "insert into studio.assessments(user_id,kind,subject,report,qualified) values ('other-learner','boss','Other boss','{}',true)",
    );
    await pg.exec("set studio.uid='studio-owner'");
    const db = pg as unknown as PoolClient;
    await lockIn(db, "studio-owner", "riMain");
    const report = (qualified: boolean) => ({
      qualified,
      summary: "test",
      criteria: [],
    });
    await recordBoss(
      db,
      "studio-owner",
      "riMain",
      "Completed boss",
      "code",
      "output",
      report(true),
    );
    await recordBoss(
      db,
      "studio-owner",
      "riMain",
      "Completed boss",
      "code",
      "output",
      report(true),
    );
    await recordBoss(
      db,
      "studio-owner",
      "riMain",
      "Completed boss",
      "code",
      "output",
      report(false),
    );
    await recordBoss(
      db,
      "studio-owner",
      "riMain",
      "Unqualified boss",
      "code",
      "output",
      report(false),
    );
    const saved = await chunkState(db, "studio-owner", "riMain");
    assert.deepEqual(saved.qualifiedBosses, ["Completed boss"]);
    assert.deepEqual(saved.locked, ["riMain"]);
  } finally {
    await pg.close();
  }
});
