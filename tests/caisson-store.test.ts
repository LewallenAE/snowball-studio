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
        subprocessId: "s1-p1",
        action: "advance",
        version: 0,
        reasoning: "",
      },
      {},
      async () => ({ inScope: true, hits: [] }),
    );
    await store.saveCaisson(
      "account:a",
      "s1-p1",
      0,
      start.state,
      start.reply,
      false,
    );
    await assert.rejects(
      store.saveCaisson(
        "account:a",
        "s1-p1",
        0,
        start.state,
        start.reply,
        false,
      ),
      /changed/i,
    );
    const observed = await store.loadCaisson("account:a");
    assert.deepEqual(observed["s1-p1"], start.state);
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
    await store.saveCaisson("account:a", "s1-p1", 1, next, "Try again", false);
    assert.deepEqual((await store.loadCaisson("account:a"))["s1-p1"], next);
    await assert.rejects(
      store.saveCaisson("account:a", "s1-p2", 0, next, "Try again", false),
      /preceding subprocess/,
    );
    assert.ok(!(await store.loadCaisson("account:a"))["s1-p2"]);
  } finally {
    await db.close();
  }
});
