import type { PoolClient } from "pg";
import { withStudent } from "./db";
import {
  CaissonError,
  unlocked,
  type Progress,
  type ProgressMap,
} from "./caisson";

const mode = "caisson-bloom-v1";

async function load(client: PoolClient, subject: string): Promise<ProgressMap> {
  const { rows } = await client.query<{ feedback: Progress }>(
    `SELECT DISTINCT ON (chunk_id) feedback FROM studio.attempts
     WHERE user_id=$1 AND mode=$2
     ORDER BY chunk_id, created_at DESC, id DESC`,
    [subject, mode],
  );
  return Object.fromEntries(
    rows.map(({ feedback }) => [feedback.subprocess_id, feedback]),
  );
}
export function createCaissonStore(transaction = withStudent) {
  const loadCaisson = (subject: string) =>
    transaction(subject, (client) => load(client, subject));
  const saveCaisson = (
    subject: string,
    id: string,
    version: number,
    state: Progress,
    reply: string,
    passed: boolean,
  ) =>
    transaction(subject, async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
        [mode, subject],
      );
      const map = await load(client, subject);
      if (!unlocked(id, map))
        throw new CaissonError("Complete the preceding subprocess first.", 423);
      if ((map[id]?.version ?? 0) !== version)
        throw new CaissonError(
          "This drill changed. Reload its latest state.",
          409,
        );
      await client.query(
        `INSERT INTO studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback,created_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp())`,
        [
          subject,
          id,
          mode,
          reply,
          state.history.at(-2)?.text ?? "",
          passed,
          JSON.stringify(state),
        ],
      );
      return { ...map, [id]: state };
    });
  return { loadCaisson, saveCaisson };
}
export const { loadCaisson, saveCaisson } = createCaissonStore();
