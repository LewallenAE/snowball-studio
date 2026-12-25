import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { createCaissonStore } from "../src/lib/caisson-store";
import { applyCaisson } from "../src/lib/caisson";

test("qualification store preserves reload history, rejects stale version and isolates accounts on the actual schema", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      await readFile(new URL("../db/001.sql", import.meta.url), "utf8"),
    );
    await db.exec(
      "CREATE ROLE caisson_learner; GRANT USAGE ON SCHEMA studio TO caisson_learner; GRANT SELECT, INSERT ON studio.attempts TO caisson_learner; SET ROLE caisson_learner",
    );
    const store = createCaissonStore((subject, work) =>
      db.transaction(async (tx) => {
        await tx.query("SELECT set_config('studio.uid',$1,true)", [subject]);
        return work(tx as unknown as PoolClient);
      }),
    );
    const start = await applyCaisson(
      {
        qualificationId: "Q01",
        action: "advance",
        version: 0,
        evidence: [],
        reasoning: "",
      },
      {},
    );
    await store.saveCaisson(
      "account:a",
      "Q01",
      0,
      start.state,
      start.reply,
      false,
    );
    await assert.rejects(
      store.saveCaisson("account:a", "Q01", 0, start.state, start.reply, false),
      /changed/i,
    );
    const observed = await store.loadCaisson("account:a");
    assert.deepEqual(observed.Q01, start.state);
    assert.deepEqual(await store.loadCaisson("account:b"), {});
    const next = {
      ...start.state,
      version: 2,
      history: [
        ...start.state.history,
        { role: "learner" as const, text: "Second attempt" },
        { role: "mentor" as const, text: "Try again" },
      ],
      weakSpots: ["Evidence"],
    };
    await store.saveCaisson("account:a", "Q01", 1, next, "Try again", false);
    assert.deepEqual((await store.loadCaisson("account:a")).Q01, next);
    await assert.rejects(
      store.saveCaisson("account:a", "Q02", 0, next, "Try again", false),
      /Qualify on Q01 first/,
    );
    assert.ok(!(await store.loadCaisson("account:a")).Q02);
  } finally {
    await db.close();
  }
});
