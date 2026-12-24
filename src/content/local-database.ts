export const localGitignore = ".env\n.env.*\n!.env.example\n/bin/";
const demoPassword = "change-me-local-only";
export const localDatabaseUrl = (database: string) =>
  `postgresql://postgres:${demoPassword}@127.0.0.1:5432/${database}?sslmode=disable`;

export const localEnvExample = [
  "# Sample values for a disposable loopback-only Postgres. Never use these in production.",
  `DB_PASSWORD=${demoPassword}`,
  `DATABASE_URL=${localDatabaseUrl("postgres")}`,
].join("\n");

export const bashCreateLocalEnvExample = [
  "if [ ! -e .env.example ]; then",
  "  cat > .env.example <<'ENV_EXAMPLE'",
  localEnvExample,
  "ENV_EXAMPLE",
  "fi",
].join("\n");
export const bashCopyLocalEnv = "test -e .env || cp .env.example .env";
export const bashExportLocalEnv = "set -a\n. ./.env\nset +a";
export const bashLoadLocalEnv = bashCopyLocalEnv + "\n" + bashExportLocalEnv;
export const powerShellLocalEnv = [
  "if (-not (Test-Path .env)) { Copy-Item .env.example .env }",
  `$env:DB_PASSWORD = '${demoPassword}'`,
  `$env:DATABASE_URL = '${localDatabaseUrl("postgres")}'`,
].join("\n");

export type DatabaseSetup = "local" | "integration" | "worker" | "lease" | "ci";
export const testDatabases = {
  integration: { key: "IDLE_TEST_DATABASE_URL", database: "idle_engine_test" },
  worker: { key: "RAVEN_TEST_DB_URL", database: "idle_engine_worker_test" },
  lease: { key: "LEASE_TEST_DB_URL", database: "idle_engine_lease_test" },
  ci: { key: "DATABASE_URL", database: "idle_engine_ci_test" },
} as const;
