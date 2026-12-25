import type { PoolClient } from "pg";
import { withStudent } from "./db";
import { CaissonError, type Progress, type ProgressMap } from "./caisson";
import type { PilotId } from "./caisson-types";

const chunk = (id: PilotId) => "caisson-qual-v1:" + id;
const mode = "caisson-qualification";

async function load(client: PoolClient, subject: string): Promise<ProgressMap> {
  const map: ProgressMap = {};
  for (const id of ["Q01", "Q02"] as const) {
    const { rows } = await client.query<{ feedback: Progress }>(
      `SELECT feedback FROM studio.attempts
       WHERE user_id=$1 AND chunk_id=$2 AND mode=$3
       ORDER BY created_at DESC, id DESC LIMIT 16`,
      [subject, chunk(id), mode],
    );
    if (rows[0])
      map[id] = {
        ...rows[0].feedback,
        history: rows
          .slice()
          .reverse()
          .flatMap((row) => row.feedback.history),
      };
  }
  return map;
}

export function createCaissonStore(transaction = withStudent) {
  const loadCaisson = (subject: string) =>
    transaction(subject, (c) => load(c, subject));

  const saveCaisson = (
    subject: string,
    id: PilotId,
    version: number,
    state: Progress,
    reply: string,
    passed: boolean,
  ) =>
    transaction(subject, async (client) => {
      // A provider call happens before this transaction. Lock only the scoped
      // compare-and-append so overlapping tabs cannot both advance the same rep.
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",
        [mode, subject],
      );
      const map = await load(client, subject);
      if ((map[id]?.version ?? 0) !== version)
        throw new CaissonError(
          "This drill changed. Reload its latest state.",
          409,
        );
      if (id === "Q02" && map.Q01?.stage !== "carry")
        throw new CaissonError("Qualify on Q01 first.", 423);
      const snapshot = { ...state, history: state.history.slice(-2) };
      await client.query(
        `INSERT INTO studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback,created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp())`,
        [
          subject,
          chunk(id),
          mode,
          reply,
          snapshot.history[0]?.text ?? "",
          passed,
          JSON.stringify(snapshot),
        ],
      );
      return { ...map, [id]: state };
    });

  return { loadCaisson, saveCaisson };
}
export const { loadCaisson, saveCaisson } = createCaissonStore();
