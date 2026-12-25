import { sprintSqlTargets } from "./sprint-file-targets";

const common = ["riPlayerSchema", "riLedger"];
export const sprintTestCases = {
  riReplayTest: {
    database: "idle_engine_replay_test",
    key: "IDLE_TEST_DATABASE_URL",
    test: "TestGrantReplay",
    migrations: common,
  },
  riRace: {
    database: "idle_engine_race_test",
    key: "IDLE_TEST_DATABASE_URL",
    test: "TestClaimRace",
    migrations: [...common, "riCursor"],
  },
  riJobRecovery: {
    database: "idle_engine_worker_test",
    key: "RAVEN_TEST_DB_URL",
    test: "TestRewardWorkerRecovery",
    migrations: [...common, "riCursor", "riJobSchema"],
  },
} as const;
export type SprintTestLesson = keyof typeof sprintTestCases;
export function isSprintTestLesson(id: string): id is SprintTestLesson {
  return Object.hasOwn(sprintTestCases, id);
}
export function sprintTestSetup(id: SprintTestLesson) {
  const { database, key, test, migrations } = sprintTestCases[id];
  const files = migrations.map((lesson) => {
    const path = sprintSqlTargets[lesson];
    if (!path) throw Error("Missing sprint migration for " + lesson);
    return path;
  });
  // The Unit 03 URI format, restricted to loopback. Preserve the learner's
  // user/password, published port and SSL mode without printing them.
  // Reject other query options: libpq permits host overrides in the query.
  const exportUrl = [
    String.raw`local_pg='^(postgres(ql)?://([^/@?#]+@)?(127\.0\.0\.1|localhost)(:[0-9]+)?)/[^/?#]+(\?sslmode=(disable|allow|prefer|require|verify-ca|verify-full))?$'`,
    "if [[ ${DATABASE_URL:-} =~ $local_pg ]]; then",
    "  export " +
      key +
      '="${BASH_REMATCH[1]}/' +
      database +
      '${BASH_REMATCH[6]}"',
    "else",
    "  unset " + key,
    '  printf "%s\\n" "Load a loopback DATABASE_URL from your Unit 03 .env first." >&2',
    "fi",
  ].join("\n");
  const prepare = [
    ': "${' + key + ':?Set the local test URL above first}"',
    `psql -X "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'CREATE DATABASE ${database}' &&`,
    files
      .map(
        (file) =>
          `  psql -X "$${key}" -v ON_ERROR_STOP=1 --single-transaction -f ${file}`,
      )
      .join(" &&\n"),
  ].join("\n");
  return {
    key,
    test,
    database,
    files,
    exportUrl,
    prepare,
    run: `go test -race ./internal/store -run '^${test}$' -count=1 -v`,
  };
}
