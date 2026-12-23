import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import {
  canProxyAuthPost,
  learnerAccount,
  ownerSubject,
} from "../src/lib/accounts";
import {
  chunkState,
  getDrill,
  history,
  lockIn,
  save,
} from "../src/lib/practice";

test("email verification and a stable identity gate each learner partition", (t) => {
  const before = process.env;
  process.env = {
    ...before,
    STUDIO_OWNER_EMAIL: "owner@example.test",
    STUDIO_PUBLIC_SIGNUP: "true",
  };
  t.after(() => {
    process.env = before;
  });
  const alice = {
    id: "alice",
    email: "alice@example.test",
    emailVerified: true,
  };
  assert.deepEqual(learnerAccount(alice), {
    subject: "neon:alice",
    canUseAI: false,
  });
  assert.equal(
    learnerAccount({ ...alice, email: "new@example.test" })?.subject,
    "neon:alice",
  );
  assert.notEqual(
    learnerAccount({ ...alice, id: ownerSubject })?.subject,
    ownerSubject,
  );
  assert.equal(learnerAccount({ ...alice, emailVerified: false }), null);
  assert.deepEqual(learnerAccount({ ...alice, email: "OWNER@example.test" }), {
    subject: ownerSubject,
    canUseAI: true,
  });
  process.env.STUDIO_PUBLIC_SIGNUP = "false";
  assert.equal(learnerAccount(alice), null);
});

test("auth proxy allows email-code signup but not cross-origin or unrelated auth endpoints", async (t) => {
  const before = process.env;
  process.env = {
    ...before,
    STUDIO_OWNER_EMAIL: "owner@example.test",
    STUDIO_PUBLIC_SIGNUP: "true",
  };
  t.after(() => {
    process.env = before;
  });
  const code = "email-otp/send-verification-otp";
  const verify = "sign-in/email-otp";
  const signup = { email: "learner@example.test", type: "sign-in" };
  function req(body: unknown, origin = "https://studio.example.test") {
    return new Request("https://studio.example.test/api/auth/request", {
      method: "POST",
      headers: { origin },
      body: JSON.stringify(body),
    });
  }
  assert(await canProxyAuthPost(req(signup), code));
  assert(
    await canProxyAuthPost(req({ email: signup.email, otp: "123456" }), verify),
  );
  assert(
    !(await canProxyAuthPost(req(signup, "https://else.example.test"), code)),
  );
  assert(!(await canProxyAuthPost(req(signup), "admin/create-user")));
  assert(
    !(await canProxyAuthPost(
      req({ ...signup, type: "forget-password" }),
      code,
    )),
  );
  assert(
    !(await canProxyAuthPost(
      req({ ...signup, extra: "a".repeat(5000) }),
      code,
    )),
  );
  process.env.STUDIO_PUBLIC_SIGNUP = "false";
  assert(!(await canProxyAuthPost(req(signup), code)));
  assert(
    await canProxyAuthPost(
      req({ ...signup, email: "owner@example.test" }),
      code,
    ),
  );
});

test("Postgres keeps new accounts isolated and preserves the original owner partition", async () => {
  const pg = new PGlite();
  try {
    for (const path of ["db/001.sql", "db/002.sql"])
      await pg.exec(readFileSync(path, "utf8"));
    await pg.exec(
      "create role studio_test; grant usage on schema studio to studio_test; grant select, insert, update on all tables in schema studio to studio_test; set role studio_test",
    );
    const db = pg as unknown as PoolClient;
    for (const id of [ownerSubject, "neon:alice", "neon:bob"]) {
      await pg.query("select set_config('studio.uid',$1,false)", [id]);
      await lockIn(db, id, "lesson-" + id);
      await save(db, id, "shared", {
        prompt: "Private to " + id,
        solution: "x=1",
        model: "test",
      });
    }
    await pg.query("select set_config('studio.uid',$1,false)", ["neon:alice"]);
    const [alice] = await history(db, "neon:alice", "shared");
    assert.equal(alice.prompt, "Private to neon:alice");
    assert.deepEqual((await chunkState(db, "neon:alice", "shared")).locked, [
      "lesson-neon:alice",
    ]);
    assert.deepEqual(await history(db, ownerSubject, "shared"), []);
    assert.deepEqual((await chunkState(db, "neon:bob", "shared")).locked, []);
    await assert.rejects(
      getDrill(db, "neon:bob", "shared", alice.id),
      /Drill unavailable/,
    );
    await assert.rejects(
      lockIn(db, ownerSubject, "injected"),
      /row-level security/,
    );
    await pg.query("select set_config('studio.uid',$1,false)", [ownerSubject]);
    assert.deepEqual((await chunkState(db, ownerSubject, "shared")).locked, [
      "lesson-studio-owner",
    ]);
  } finally {
    await pg.close();
  }
});
