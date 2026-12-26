import type { PoolClient } from "pg";
import { withStudent } from "./db";
import { CaissonError } from "./caisson";
import { initialTraining } from "./rl-training";
import type { TrainingState } from "./rl-training-types";

const mode = "caisson-edip-v1";
const key = "rl-training";
async function read(
  client: PoolClient,
  subject: string,
): Promise<TrainingState> {
  const { rows } = await client.query<{ feedback: TrainingState }>(
    `SELECT feedback FROM studio.attempts WHERE user_id=$1 AND mode=$2 AND chunk_id=$3
     ORDER BY created_at DESC, id DESC LIMIT 1`,
    [subject, mode, key],
  );
  return rows[0]?.feedback ?? initialTraining;
}
export function createTrainingStore(transaction = withStudent) {
  return {
    load: (subject: string) =>
      transaction(subject, (client) => read(client, subject)),
    save: (
      subject: string,
      version: number,
      next: TrainingState,
      answer: string,
      passed: boolean,
    ) =>
      transaction(subject, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
          [mode, subject],
        );
        if ((await read(client, subject)).version !== version) {
          throw new CaissonError(
            "This rep changed in another tab. Reload the current stage.",
            409,
          );
        }
        await client.query(
          `INSERT INTO studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback,created_at)
           VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp())`,
          [
            subject,
            key,
            mode,
            next.status,
            answer,
            passed,
            JSON.stringify(next),
          ],
        );
      }),
  };
}
export const trainingStore = createTrainingStore();
