import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { createTrainingStore } from "../src/lib/rl-training-store";
import { initialTraining } from "../src/lib/rl-training";

test("the full training track saves isolated progress and rejects a stale concurrent writer", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      await readFile(new URL("../db/001.sql", import.meta.url), "utf8"),
    );
    await db.exec(
      "CREATE ROLE edip_learner; GRANT USAGE ON SCHEMA studio TO edip_learner; GRANT SELECT, INSERT ON studio.attempts TO edip_learner; SET ROLE edip_learner",
    );
    const store = createTrainingStore((subject, work) =>
      db.transaction(async (tx) => {
        await tx.query("SELECT set_config('studio.uid',$1,true)", [subject]);
        return work(tx as unknown as PoolClient);
      }),
    );
    const next = {
      ...initialTraining,
      phase: "demonstrate" as const,
      version: 1,
    };
    await store.save("edip:a", 0, next, "", true);
    await assert.rejects(store.save("edip:a", 0, next, "", true), /changed/i);
    assert.deepEqual(await store.load("edip:a"), next);
    assert.deepEqual(await store.load("edip:b"), initialTraining);
  } finally {
    await db.close();
  }
});
