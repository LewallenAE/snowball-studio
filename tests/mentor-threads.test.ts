import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { modules } from "../src/content/tracks";
import {
  handleMentorThreads,
  validMentorScope,
} from "../src/lib/mentor-threads";

const origin = "https://studio.example.test";
const scope = "t0:ticket:riPlayerLoad";
const other = "t4:problem:0:1";
const a = "8a953b59-d77d-4e6c-a330-acde331a24c8";
const b = "a8c8ec2b-9b55-45a1-a371-704090ff393d";
const c = "01b01b20-ec26-4964-b990-cb6f9b5dee63";
function request({
  target = scope,
  data,
  cookie = "session=fixture",
  from = origin,
}: {
  target?: string;
  data?: Record<string, unknown>;
  cookie?: string;
  from?: string;
} = {}) {
  return new Request(origin + "/api/mentor/threads?scope=" + target, {
    method: data ? "POST" : "GET",
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(data ? { origin: from, "Content-Type": "application/json" } : {}),
    },
    body: data ? JSON.stringify({ scope: target, ...data }) : undefined,
  });
}

test("scopes match stable unit anchors across all tracks and existing DSA rungs", () => {
  for (const track of modules)
    for (const unit of track.units)
      assert(validMentorScope(`t${track.id}:ticket:${unit.chunks.at(-1)!.id}`));
  assert(validMentorScope(other));
  assert(!validMentorScope("t4:problem:0:99999"));
  assert(!validMentorScope("t0:ticket:riPool"));
  assert(!validMentorScope("t5:ticket:riPlayerLoad"));
  assert(!validMentorScope("t0:ticket:riPlayerLoad\n"));
});

test("mentor history fails closed on missing session and cross-origin writes", async () => {
  const neverDB = async () => assert.fail("should not reach database");
  const neverAuth = async () => assert.fail("should not reach auth");
  const noCookie = await handleMentorThreads(
    request({ cookie: "" }),
    neverAuth,
    neverDB,
  );
  assert.equal(noCookie.status, 401);
  assert.equal(noCookie.headers.get("cache-control"), "private, no-store");
  const unverified = await handleMentorThreads(
    request(),
    async () => null,
    neverDB,
  );
  assert.equal(unverified.status, 401);
  const crossOrigin = await handleMentorThreads(
    request({ from: "https://other.example.test", data: { action: "create" } }),
    neverAuth,
    neverDB,
  );
  assert.equal(crossOrigin.status, 403);
  const account = async () => ({ subject: "neon:alice", canUseAI: false });
  for (const data of [
    {
      action: "append",
      id: a,
      messages: [{ role: "mentor", text: "not allowed first" }],
    },
    {
      action: "append",
      id: a,
      messages: [{ role: "learner", text: "x".repeat(2001) }],
    },
    {
      action: "append",
      id: a,
      messages: [{ role: "learner", text: "x".repeat(82 * 1024) }],
    },
    { action: "create", id: "bad-id" },
  ]) {
    const bad = await handleMentorThreads(request({ data }), account, neverDB);
    assert.equal(bad.status, 400);
  }
});

test("persistent scoped chats isolate accounts, preserve active thread, and cascade deletes", async () => {
  const pg = new PGlite();
  try {
    for (const path of ["db/001.sql", "db/002.sql", "db/003.sql", "db/003.sql"])
      await pg.exec(readFileSync(path, "utf8"));
    await pg.exec(`CREATE ROLE studio_test NOBYPASSRLS NOSUPERUSER;
      GRANT USAGE ON SCHEMA studio TO studio_test;
      GRANT SELECT, INSERT, UPDATE, DELETE ON studio.mentor_threads,
        studio.mentor_messages, studio.mentor_active_threads TO studio_test;
      SET ROLE studio_test;`);
    let subject = "neon:alice";
    const send = (data?: Record<string, unknown>, target = scope) =>
      handleMentorThreads(
        request({ data, target }),
        async () => ({ subject, canUseAI: subject === "neon:alice" }),
        (id, work) =>
          pg.transaction(async (tx) => {
            await tx.query("SELECT set_config('studio.uid', $1, true)", [id]);
            return work(tx as unknown as PoolClient);
          }),
      );
    const snapshot = async (
      data?: Record<string, unknown>,
      target?: string,
    ) => {
      const result = await send(data, target);
      const body = await result.json();
      assert.equal(result.status, 200, JSON.stringify(body));
      return body;
    };
    assert.deepEqual(await snapshot(), {
      threads: [],
      activeId: null,
      canUseAI: true,
    });
    assert.equal((await snapshot({ action: "create", id: a })).activeId, a);
    assert.equal(
      (await snapshot({ action: "create", id: a })).threads.length,
      1,
    );
    assert.equal((await snapshot({ action: "create", id: b })).activeId, b);

    const messages = [
      { role: "learner", text: "What does   pgxpool do?" },
      { role: "mentor", text: "It manages a pool.", model: "test/unit" },
    ];
    const append = { action: "append", id: a, messages, requestId: c };
    const afterAppend = await snapshot(append);
    assert.deepEqual(
      await snapshot(append),
      afterAppend,
      "retrying a saved append must not duplicate it",
    );
    assert.equal(
      afterAppend.activeId,
      b,
      "background append must not switch chat",
    );
    assert.deepEqual(
      afterAppend.threads.find((t: { id: string }) => t.id === a),
      { id: a, title: "What does pgxpool do?", messages },
    );

    const note = { role: "learner", text: "A later question" };
    await snapshot({ action: "append", id: a, messages: [note] });
    assert.equal((await snapshot({ action: "select", id: a })).activeId, a);
    assert.equal(
      (await snapshot({ action: "create", id: c }, other)).activeId,
      c,
    );
    assert.equal(
      (await snapshot()).activeId,
      a,
      "different ticket cannot switch chat",
    );
    assert.deepEqual((await snapshot()).threads[0], {
      id: a,
      title: "What does pgxpool do?",
      messages: [...messages, note],
    });
    assert.equal((await send({ action: "select", id: a }, other)).status, 404);

    subject = "neon:bob";
    assert.deepEqual(await snapshot(), {
      threads: [],
      activeId: null,
      canUseAI: false,
    });
    for (const edit of [
      { action: "select", id: a },
      { action: "append", id: a, messages: [note] },
      { action: "delete", id: a },
    ])
      assert.equal((await send(edit)).status, 404);
    // The same random ID in a different account is completely independent.
    assert.equal((await snapshot({ action: "create", id: a })).activeId, a);
    assert.equal((await snapshot()).threads[0].messages.length, 0);

    // Independently exercise DB policy without the application's WHERE clause.
    await pg.transaction(async (tx) => {
      await tx.query("SELECT set_config('studio.uid', 'neon:bob', true)");
      assert.deepEqual(
        (await tx.query("SELECT DISTINCT user_id FROM studio.mentor_threads"))
          .rows,
        [{ user_id: "neon:bob" }],
      );
      assert.deepEqual(
        (await tx.query("SELECT * FROM studio.mentor_messages")).rows,
        [],
      );
      assert.deepEqual(
        (
          await tx.query(
            "SELECT DISTINCT user_id FROM studio.mentor_active_threads",
          )
        ).rows,
        [{ user_id: "neon:bob" }],
      );
    });
    await assert.rejects(
      pg.transaction(async (tx) => {
        await tx.query("SELECT set_config('studio.uid', 'neon:bob', true)");
        await tx.query(
          "INSERT INTO studio.mentor_threads (user_id, ticket_id) VALUES ('neon:alice', $1)",
          [scope],
        );
      }),
      /row-level security/,
    );

    subject = "neon:alice";
    const afterDelete = await snapshot({ action: "delete", id: a });
    assert.equal(afterDelete.activeId, b);
    assert.deepEqual(
      afterDelete.threads.map((thread: { id: string }) => thread.id),
      [b],
    );
    assert.equal((await snapshot({ action: "delete", id: b })).activeId, null);
    assert.equal((await snapshot(undefined, other)).activeId, c);
    await pg.transaction(async (tx) => {
      await tx.query("SELECT set_config('studio.uid', 'neon:alice', true)");
      assert.deepEqual(
        (await tx.query("SELECT * FROM studio.mentor_messages")).rows,
        [],
      );
    });
  } finally {
    await pg.close();
  }
});
