// Assemble the exact authored snippets into their advertised package layout.
// Supply an empty, disposable PostgreSQL database via IDLE_WORKFLOW_DATABASE_URL
// to also verify migrations, go run, real transactions, and the crash/restart.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import pg from "pg";
import { express } from "../src/content/tracks/index.ts";
import {
  lessonPlacement,
  fixtureFile,
  fixedGrant,
  timedGrant,
  serverMain,
  probeMain,
  workerMain,
  playerFunction,
  claimFunction,
  replayFixturePrefix,
  raceFixturePrefix,
  poolHeader,
  playerHeader,
  claimHeader,
  replayTestHeader,
  raceTestHeader,
  workerTestHeader,
  laterClaimHeader,
  enqueueHeader,
  workHeader,
  loopHeader,
  routeHeader,
  handlerHeader,
} from "../src/content/engineering-workflow.ts";

const dir = mkdtempSync(join(tmpdir(), "idle-engine-workflow-"));
const url = process.env.IDLE_WORKFLOW_DATABASE_URL;
const pool = url ? new pg.Pool({ connectionString: url }) : null;
const env = { ...process.env };
if (url)
  Object.assign(env, {
    DATABASE_URL: url,
    IDLE_TEST_DATABASE_URL: url,
    RAVEN_TEST_DB_URL: url,
  });
else
  for (const name of [
    "DATABASE_URL",
    "IDLE_TEST_DATABASE_URL",
    "RAVEN_TEST_DB_URL",
  ])
    delete env[name];
delete env.RAVEN_TEST_WORKER;

const code = (id) => {
  const card = express.find((c) => c.id === id);
  assert(card, id);
  return card.syntax;
};
const file = (path, text) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text + "\n");
};
const source = (id, text = code(id)) => file(lessonPlacement(0, id).file, text);
const go = (...args) => {
  const result = spawnSync(process.env.GO_BIN || "go", args, {
    cwd: dir,
    env,
    encoding: "utf8",
    timeout: 180_000,
  });
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  if (result.error) throw result.error;
  assert.equal(result.status, 0, args.join(" "));
  return result.stdout;
};

try {
  go("mod", "init", "idle-engine");
  source("riMain");
  assert.match(go("run", "./cmd/server"), /engine ready/);

  source("riReward", "package reward\n\n" + code("riReward"));
  source("riTest", "package reward\n\n" + code("riTest"));
  go("test", "-race", "./internal/reward");

  go("mod", "edit", "-require=github.com/jackc/pgx/v5@v5.7.6");
  source("riPool", poolHeader + "\n\n" + code("riPool"));
  source(
    "riPlayerLoad",
    playerHeader +
      "\n\n" +
      playerFunction +
      " {\n" +
      code("riPlayerLoad") +
      "\n}",
  );
  file("cmd/dbprobe/main.go", probeMain);

  source(
    "riTx",
    claimHeader +
      "\n\n" +
      claimFunction +
      " {\n" +
      code("riTx").replace(
        "// claim work goes here\nreturn tx.Commit(ctx)",
        code("riAtomic"),
      ) +
      "\n}",
  );
  file("internal/store/testdb_test.go", fixtureFile);
  source(
    "riReplayTest",
    replayTestHeader +
      "\n" +
      replayFixturePrefix +
      "\n" +
      code("riReplayTest") +
      "\n}",
  );

  source("riRoute", routeHeader + "\n\n" + code("riRoute"));
  source("riHandle", handlerHeader + "\n\n" + code("riHandle"));
  source("riHTTPTest");
  file("cmd/server/main.go", serverMain);
  // Unit 05 needs to build before the Unit 06 callback exists.
  go("test", "-mod=mod", "-race", "./cmd/server", "./internal/http");

  const migrations = ["riPlayerSchema", "riLedger", "riCursor", "riJobSchema"];
  for (const id of migrations) source(id);
  if (pool) {
    const r = await pool.query(
      "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname = 'public'",
    );
    assert.equal(r.rows[0].count, 0, "use an empty disposable database");
    const client = await pool.connect();
    try {
      for (const id of migrations)
        await client.query("BEGIN;\n" + code(id) + "\nCOMMIT;");
    } finally {
      client.release();
    }
    assert.match(go("run", "./cmd/dbprobe"), /^25\s*$/);
  }

  if (pool) {
    await pool.query("INSERT INTO players (id, gold) VALUES (1, 0)");
    go("build", "-buildvcs=false", "-o", "server", "./cmd/server");
    const child = spawn(join(dir, "server"), [], {
      cwd: dir,
      env,
      stdio: "inherit",
    });
    const stopped = new Promise((resolve, reject) => {
      child.on("error", reject);
      child.on("exit", (code, signal) => resolve({ code, signal }));
    });
    try {
      const endpoint = "http://127.0.0.1:8080/claims/1";
      let ready = false;
      for (let i = 0; i < 50 && child.exitCode == null; i++) {
        try {
          const r = await fetch(endpoint, { signal: AbortSignal.timeout(200) });
          if (r.status === 405) {
            ready = true;
            break;
          }
        } catch {}
        await sleep(50);
      }
      assert(ready, "local server did not start");
      for (let i = 0; i < 2; i++)
        assert.equal(
          (
            await fetch(endpoint, {
              method: "POST",
              headers: { "Idempotency-Key": "release-smoke" },
              signal: AbortSignal.timeout(5000),
            })
          ).status,
          204,
        );
      const verify = await pool.query("SELECT gold FROM players WHERE id = 1");
      assert.equal(String(verify.rows[0].gold), "12");
      console.log("Real HTTP replay: 204 twice, 12 gold stored once");
    } finally {
      child.kill("SIGTERM");
      const exit = await Promise.race([
        stopped,
        sleep(6000, null, { ref: false }),
      ]);
      if (!exit) child.kill("SIGKILL");
      assert.equal(exit?.code, 0, "server did not shut down cleanly");
    }
  }

  source(
    "riCreditThrough",
    laterClaimHeader +
      "\n\n" +
      code("riCreditThrough") +
      "\n\n" +
      code("riTimestampRequest"),
  );
  source(
    "riRace",
    raceTestHeader + "\n" + raceFixturePrefix + "\n" + code("riRace") + "\n}",
  );
  file(
    "cmd/server/main.go",
    serverMain
      .replace(fixedGrant, timedGrant)
      .replace('    "idle-engine/internal/reward"\n', ""),
  );

  source("riJobEnqueue", enqueueHeader + "\n\n" + code("riJobEnqueue"));
  source("riJobStep", workHeader + "\n\n" + code("riJobStep"));
  source("riJobLoop", loopHeader + "\n\n" + code("riJobLoop"));
  file("cmd/worker/main.go", workerMain);
  source("riJobRecovery", workerTestHeader + "\n" + code("riJobRecovery"));

  go("vet", "-mod=mod", "./...");
  const all = go("test", "-mod=mod", "-race", "-count=1", "-v", "./...");
  if (pool)
    for (const name of [
      "TestGrantReplay",
      "TestClaimRace",
      "TestRewardWorkerRecovery",
    ])
      assert.match(
        all,
        new RegExp("--- PASS: " + name + " "),
        name + " did not execute",
      );
  console.log(
    pool
      ? "Native Go + Postgres workflow passed"
      : "Native Go workflow compiles; DB checks skipped without a disposable DB",
  );
} finally {
  if (pool) await pool.end();
  rmSync(dir, { recursive: true, force: true });
}
