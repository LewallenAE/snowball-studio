import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  bashLoadLocalEnv,
  bashCreateLocalEnvExample,
  localEnvExample,
  localGitignore,
} from "../src/content/local-database";
import { lessonPlacement } from "../src/content/engineering-workflow";
import { express } from "../src/content/tracks";
import { redactBossOutput } from "../src/lib/boss-evidence";

test("clean checkout can copy and export the matching local-only samples without overwriting .env", () => {
  const cwd = mkdtempSync(join(tmpdir(), "studio-env-"));
  const bash = (cmd: string) => {
    const r = spawnSync("bash", ["-ec", cmd], { cwd, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  try {
    bash(bashCreateLocalEnvExample);
    assert.equal(
      readFileSync(join(cwd, ".env.example"), "utf8"),
      localEnvExample + "\n",
    );
    writeFileSync(join(cwd, ".gitignore"), localGitignore);
    const [pass, address] = bash(
      bashLoadLocalEnv +
        '\nsh -c \'printf "%s\\n" "$DB_PASSWORD" "$DATABASE_URL"\'',
    )
      .trim()
      .split("\n");
    const url = new URL(address);
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.pathname, "/postgres");
    assert.equal(url.password, pass);
    assert.equal(url.searchParams.get("sslmode"), "disable");
    bash('printf "DB_PASSWORD=retained\\n" > .env\n' + bashLoadLocalEnv);
    assert.equal(
      readFileSync(join(cwd, ".env"), "utf8"),
      "DB_PASSWORD=retained\n",
    );

    bash(
      "git init -q && git check-ignore .env && ! git check-ignore .env.example",
    );
    const composePassword = express.find((x) => x.id === "password")!.syntax;
    assert.match(composePassword, /POSTGRES_PASSWORD: \$\{DB_PASSWORD:/);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("local environment references precede database commands and stay scoped to disposable test targets", () => {
  for (const id of ["password", "startDB"]) {
    const p = lessonPlacement(0, id)!;
    assert.equal(p.databaseSetup, "local");
    const files = p.setup?.map((x) => x.file);
    assert(
      files?.includes(".env.example") && files?.includes(".gitignore"),
      id,
    );
  }
  for (const id of [
    "riPlayerSchema",
    "riPlayerLoad",
    "riSmoke",
    "riJobSchema",
    "riJobLoop",
  ])
    assert.equal(lessonPlacement(0, id)?.databaseSetup, "local", id);
  assert.equal(
    lessonPlacement(0, "riReplayTest")?.databaseSetup,
    "integration",
  );
  assert.equal(lessonPlacement(0, "riJobRecovery")?.databaseSetup, "worker");
  assert.match(
    lessonPlacement(3, "leaseJobSchema")!.verify,
    /\$LEASE_TEST_DB_URL/,
  );
});

test("boss evidence keeps test results but masks pasted passwords and connection strings", () => {
  const result = redactBossOutput(
    [
      'psql "$DATABASE_URL" -f migrations/001_players.sql',
      "DATABASE_URL=postgresql://postgres:fake-db-secret@127.0.0.1/postgres",
      "    POSTGRES_PASSWORD: fake-compose-secret",
      'RAVEN_TEST_DB_URL="postgres://postgres:fake-test-secret@localhost/db"',
      "failure while dialing postgres://postgres:fake-driver-secret@localhost/db",
      "--- PASS: TestGrantReplay (0.01s)",
      "ok   idle-engine/internal/store",
    ].join("\n"),
  );
  assert.doesNotMatch(result, /fake-\w+-secret/);
  assert.match(result, /psql "\$DATABASE_URL" -f migrations\/001_players.sql/);
  assert.match(result, /--- PASS: TestGrantReplay/);
  assert.match(result, /ok   idle-engine\/internal\/store/);
});

test("redaction keeps loopback port evidence through both client and server but hides secrets and remote targets", () => {
  const output = [
    'export DATABASE_URL="postgresql://fake-user:fake-password@127.0.0.1:5433/private-db?sslmode=disable"',
    "psql connected using postgres://user:fake-password@private.example.test:5433/private-db",
    "PGPASSWORD: fake-env-secret",
    "--- PASS: TestGrantReplay",
  ].join("\n");
  const masked = redactBossOutput(output);
  assert.equal(redactBossOutput(masked), masked);
  assert.match(
    masked,
    /DATABASE_URL=\[REDACTED DATABASE URL; local endpoint 127\.0\.0\.1:5433\]/,
  );
  assert.doesNotMatch(masked, /fake-|private\.example|private-db|sslmode/);
  assert.match(masked, /--- PASS: TestGrantReplay/);
});
