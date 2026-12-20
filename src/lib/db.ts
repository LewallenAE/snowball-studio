import { Pool, type PoolClient } from "pg";
let pool: Pool | undefined;
function databasePool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw Error("Missing database");
  const url = new URL(connectionString);
  url.searchParams.set("sslmode", "verify-full");
  pool ??= new Pool({
    connectionString: url.toString(),
    max: 3,
    connectionTimeoutMillis: 7000,
  });
  return pool;
}
// Call only with a server-verified session subject. Never expose raw SQL to students.
export async function withStudent<T>(
  subject: string,
  work: (client: PoolClient) => Promise<T>,
) {
  if (!subject.trim()) throw Error("Missing student");
  const client = await databasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('studio.uid',$1,true)", [subject]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function databaseHealth() {
  const { rows } = await databasePool().query<{
    connected: number;
    progress_table: string | null;
    drills_ready: boolean;
  }>(
    "SELECT 1 AS connected, to_regclass('studio.progress')::text AS progress_table, to_regclass('studio.drills') IS NOT NULL AS drills_ready",
  );
  return {
    connected: rows[0]?.connected === 1,
    schemaReady: rows[0]?.progress_table === "studio.progress",
    drillsReady: rows[0]?.drills_ready === true,
  };
}
