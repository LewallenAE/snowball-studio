import { lessonPlacement } from "../src/content/engineering-workflow";
import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { chunks, express, modules, plan } from "../src/content/tracks";
import {
  sprintSqlTargets,
  applySprintSql,
} from "../src/content/sprint-file-targets";
import { generateSnowballBatch, mutation } from "../src/lib/instructor";
import { getDrill, history } from "../src/lib/practice";
import { completeBatch } from "../src/lib/batch";
import { hasNamedContract } from "../src/lib/ticket-contract";
import type { PoolClient } from "pg";

const card = (id: string) => chunks.find((c) => c.id === id)!;

test("every published lesson case renders its declared slots and every unit has a complete boss rubric", () => {
  const slots = (text: string) =>
    [
      ...new Set(
        Array.from(text.matchAll(/@(\d)(?!\d)/g), (m) => Number(m[1])),
      ),
    ].sort();
  for (const track of modules)
    for (const unit of track.units) {
      assert(unit.boss.incident.trim(), unit.title);
      assert(
        unit.boss.criteria.length &&
          unit.boss.criteria.every((line) => line.trim()),
        unit.title,
      );
      for (const c of unit.chunks) {
        const ids = slots(c.pattern.syntax);
        assert.deepEqual(ids, slots(c.pattern.task), c.id);
        for (const row of c.pattern.cases)
          for (const i of ids) assert(row[i] !== undefined, c.id + ":" + i);
      }
    }
});

test("contract-sensitive batches only use reviewed cases and never cross-join renamed prerequisites", async () => {
  for (const id of [
    "riLedger",
    "riCreditThrough",
    "riTimestampRequest",
    "riRace",
    "riJobEnqueue",
    "riJobLoop",
    "riHandle",
    "insert",
    "foreign",
    "bound",
    "allow",
    "evict",
  ]) {
    const c = card(id);
    assert(hasNamedContract(c), id);
    const scope = plan([id]).reverse();
    const batch = await generateSnowballBatch(c, scope.slice(1), []);
    assert.equal(batch.length, 5);
    for (const d of batch) {
      assert(d.fallback && d.model === "curriculum", id);
      assert.equal(
        d.prompt.split(c.name).length - 1,
        d.prompt.includes("separate fresh fixture") ? 2 : 1,
        id,
      );
      for (const prior of scope.slice(1))
        assert(!d.prompt.includes("1. " + prior.name + " ·"), id);
    }
  }
  assert.throws(() =>
    mutation(card("foreign"), { values: ["jobs", "owner_id", "bags", "uid"] }),
  );
});

test("legacy queue drill displays the exact same supplied fixture that the grader receives", async () => {
  const prompt =
    "Write two independent snippets in order, separated by a blank line.\n1. Persist pending and finished jobs · Create gold_jobs.\n2. Queue one server-owned cutoff · Write scheduleReward to insert into reward_jobs.";
  const solution = card("riJobEnqueue").reps[0].answer;
  const db = {
    query: async () => ({ rows: [{ prompt, solution }] }),
  } as unknown as PoolClient;
  const [shown] = await history(db, "learner", "riJobEnqueue");
  const saved = await getDrill(db, "learner", "riJobEnqueue", "drill-id");
  assert.equal(shown.prompt, saved.prompt);
  assert.match(saved.prompt, /starts with the worked reward_jobs schema/);
  assert.equal(saved.solution, solution);
});

test("all standalone Idle Engine SQL is labeled, and the exact migrations apply in order", async () => {
  const sql = express.filter((c) => /^(CREATE|ALTER) TABLE\b/.test(c.syntax));
  assert.deepEqual(
    sql.map((c) => c.id),
    Object.keys(sprintSqlTargets),
  );
  const db = new PGlite();
  try {
    for (const [i, c] of sql.entries()) {
      const file = sprintSqlTargets[c.id]!;
      assert.match(file, new RegExp("^migrations/00" + (i + 1) + "_"));
      assert.equal(
        applySprintSql(file),
        'psql -X "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f ' +
          file,
      );
      await db.exec("BEGIN; " + c.syntax + " COMMIT;");
    }
    await db.exec("INSERT INTO players (id, gold) VALUES (1, 0)");
    const receipt = card("riAtomic").syntax.match(
      /"(INSERT INTO claims[^"]+)"/,
    )![1];
    await db.query(receipt, [1, "fixture", 12]);
    const enqueue = card("riJobEnqueue").syntax.match(
      /"(INSERT INTO reward_jobs[^"]+)"/,
    )![1];
    const result = await db.query(enqueue, [
      1,
      new Date("2026-01-01T00:04:00Z"),
    ]);
    assert.equal(result.rows.length, 1);
  } finally {
    await db.close();
  }
});

test("Postgres parent keys and Platform limiter maps agree through the named variants", async () => {
  const pg = new PGlite();
  try {
    for (const child of card("foreign").pattern.cases) {
      const [, , parent, key] = child;
      const keys = card("key");
      const parentSql = [
        keys.syntax,
        ...keys.reps.map((rep) => rep.answer),
      ].find((source) => source.startsWith(`CREATE TABLE ${parent} (${key} `));
      assert(parentSql, child.join());
      await pg.exec(
        "BEGIN; " +
          parentSql.replace("integer", "bigint") +
          ` CREATE TABLE ${child[0]} (id bigint PRIMARY KEY); ` +
          card("foreign").pattern.syntax.replace(
            /@(\d)(?!\d)/g,
            (_, i) => child[Number(i)],
          ) +
          " ROLLBACK;",
      );
    }
  } finally {
    await pg.close();
  }
  for (const [i, [limiter, registry, id]] of card(
    "client",
  ).pattern.cases.entries()) {
    const [slot, , used] = card("allow").pattern.cases[i];
    const [timestamps, , , evictedFrom] = card("evict").pattern.cases[i];
    assert.equal(slot, `${timestamps}[${id}]`);
    assert.equal(used, limiter);
    assert.equal(evictedFrom, registry);
  }
  assert.equal(completeBatch([], plan(["riJobLoop"]).reverse()).length, 5);
});

test("every Sprint, Go Backend and Go Platform lesson has a file target and verification command", () => {
  for (const id of [0, 3, 6]) {
    const module = modules.find((m) => m.id === id)!;
    for (const unit of module.units) {
      for (const lesson of unit.chunks) {
        const placement = lessonPlacement(id, lesson.id);
        assert(
          placement?.file && placement.verify,
          `${module.title}: ${lesson.id}`,
        );
        if (id === 0 && /^\s*(CREATE|ALTER) TABLE\b/.test(lesson.syntax))
          assert.match(placement.file, /^migrations\/\d+_.+\.sql$/);
      }
    }
  }
  const pool = card("riPool").syntax;
  assert.match(
    pool,
    /pgxpool\.New\(ctx, url\)[\s\S]*context\.WithTimeout\(ctx, 3\*time.Second\)[\s\S]*pool\.Ping\(probe\)/,
  );
  assert.doesNotMatch(pool, /(?:CREATE TABLE|Exec\()/);
  assert.doesNotMatch(card("riHandle").syntax, /(?:pgxpool|pool\.|Credits\()/);
  assert.match(card("riTimestampRequest").syntax, /^func ClaimElapsed/);
  assert.doesNotMatch(card("pageQuery").syntax, /r\.Context/);
});
