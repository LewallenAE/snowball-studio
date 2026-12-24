// Execution targets for standalone SQL in the Idle Engine build, not app DB migrations.
// Order matters on a fresh local database. Apply each checked-in file once.
export const sprintSqlTargets: Readonly<Partial<Record<string, string>>> = {
  riPlayerSchema: "migrations/001_players.sql",
  riLedger: "migrations/002_claims.sql",
  riCursor: "migrations/003_reward_cursor.sql",
  riJobSchema: "migrations/004_reward_jobs.sql",
};

export function applySprintSql(file: string) {
  return `psql -X "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f ${file}`;
}
