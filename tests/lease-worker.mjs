// Fresh dedicated PostgreSQL database only. Run with:
// LEASE_TEST_DB_URL=postgres://... node --import tsx tests/lease-worker.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import backend from "../src/content/tracks/backend.ts";

const url = process.env.LEASE_TEST_DB_URL;
assert(
  url,
  "LEASE_TEST_DB_URL must point to a disposable, empty PostgreSQL database",
);
const dir = mkdtempSync(join(tmpdir(), "snowball-lease-"));
const pool = new pg.Pool({ connectionString: url });
try {
  const fixture = (backend.default ?? backend).flatMap((unit) => unit.chunks);
  const code = (id) => {
    const lesson = fixture.find((chunk) => chunk.id === id);
    assert(lesson, id);
    return lesson.syntax;
  };
  const schema = code("leaseJobSchema").split(
    "\nINSERT INTO leased_reward_jobs",
  )[0];
  const build = await pool.connect();
  try {
    await build.query("BEGIN");
    await build.query(
      "CREATE TABLE players (id bigint PRIMARY KEY, gold bigint NOT NULL)",
    );
    await build.query(schema);
    await build.query("COMMIT");
  } catch (e) {
    await build.query("ROLLBACK");
    throw e;
  } finally {
    build.release();
  }
  writeFileSync(
    join(dir, "go.mod"),
    "module snowball-lease-fixture\n\ngo 1.24\n\nrequire github.com/jackc/pgx/v5 v5.7.6\n",
  );
  writeFileSync(
    join(dir, "worker.go"),
    'package lease\n\nimport ("context"; "errors"; "github.com/jackc/pgx/v5"; "github.com/jackc/pgx/v5/pgxpool")\n\n' +
      ["leaseJobClaim", "leaseJobPay", "leaseJobDone"].map(code).join("\n\n"),
  );
  writeFileSync(
    join(dir, "worker_test.go"),
    'package lease\n\nimport ("context"; "errors"; "os"; "os/exec"; "testing"; "time"; "github.com/jackc/pgx/v5/pgxpool")\n\n' +
      code("leaseJobCrash"),
  );
  const env = { ...process.env };
  delete env.LEASE_TEST_CHILD;
  const go = process.env.GO_BIN || "go";
  const { stdout, stderr, status, error } = spawnSync(
    go,
    ["test", "-mod=mod", "-race", "-v", "-run", "^TestLeaseWorkerRecovery$"],
    { cwd: dir, env, encoding: "utf8", timeout: 150_000 },
  );
  process.stdout.write(stdout ?? "");
  process.stderr.write(stderr ?? "");
  if (error) throw error;
  assert.equal(status, 0, "native Go/Postgres crash fixture failed");
  assert.match(stdout, /--- PASS: TestLeaseWorkerRecovery /);
} finally {
  await pool.end();
  rmSync(dir, { recursive: true, force: true });
}
