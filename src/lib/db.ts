import { Pool, type PoolClient } from "pg";
let pool: Pool | undefined;
// Call only with a server-verified session subject. Never expose raw SQL to students.
export async function withStudent<T>(
  subject: string,
  work: (client: PoolClient) => Promise<T>,
) {
  if (!subject.trim() || !process.env.DATABASE_URL)
    throw Error("Missing student or database");
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  const client = await pool.connect();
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
