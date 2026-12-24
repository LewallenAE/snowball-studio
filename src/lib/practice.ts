import { clarifyLegacyFixture } from "../content/legacy-fixtures";
import {
  legacyPlayerTable,
  playerTableRevision,
  playerTableTicket,
  playerSchemaId,
  playerLoadId,
} from "../content/player-table-ticket";
import { express } from "../content/tracks";
import { clarifyRewardTestPrompt } from "../content/reward-test";
import type { PoolClient } from "pg";
import { PracticeError } from "./instructor";

function repairedPlayerTicket(chunk: string, prompt: string) {
  const table = legacyPlayerTable(chunk, prompt);
  if (!table) return null;
  return playerTableTicket(
    express.find((c) => c.id === playerSchemaId)!,
    express.find((c) => c.id === playerLoadId)!,
    table,
    true,
  );
}

export async function history(db: PoolClient, userId: string, chunk: string) {
  const { rows } = await db.query(
    `select d.id,d.prompt,d.created_at,d.created_at::text as batch_key,
 d.model='curriculum' as curated,a.passed,a.feedback,a.answer
 from studio.drills d left join lateral (select passed,feedback,answer from studio.attempts
 where user_id=d.user_id and chunk_id=d.chunk_id and feedback->>'drill'=d.id::text order by created_at desc limit 1) a on true
 where d.user_id=$1 and d.chunk_id=$2 order by d.created_at desc,d.id limit 50`,
    [userId, chunk],
  );
  return rows.map((row) => {
    const repaired = repairedPlayerTicket(chunk, row.prompt);
    // The failure on the old contradictory ticket isn't a verdict on this one.
    const obsolete =
      repaired &&
      row.passed === false &&
      row.feedback?.ticket_revision !== playerTableRevision;
    return {
      ...row,
      prompt:
        repaired?.prompt ??
        clarifyLegacyFixture(chunk, clarifyRewardTestPrompt(chunk, row.prompt)),
      ...(obsolete ? { passed: null, feedback: null } : {}),
    };
  });
}
export async function save(
  db: PoolClient,
  userId: string,
  chunk: string,
  d: { prompt: string; solution: string; model: string },
) {
  await db.query(
    "insert into studio.drills(user_id,chunk_id,prompt,solution,model) values($1,$2,$3,$4,$5)",
    [userId, chunk, d.prompt, d.solution, d.model],
  );
}
type Grade = {
  graded_by?: string;
  passed: boolean;
  advice: string;
  mistake_type?: string | null;
};
export async function getDrill(
  db: PoolClient,
  userId: string,
  chunk: string,
  id: string,
): Promise<{ prompt: string; solution: string; revision?: string }> {
  const {
    rows: [d],
  } = await db.query(
    "select prompt,solution from studio.drills where user_id=$1 and chunk_id=$2 and id=$3",
    [userId, chunk, id],
  );
  if (!d) throw new PracticeError("Drill unavailable.");
  const repaired = repairedPlayerTicket(chunk, d.prompt);
  if (repaired) return { ...repaired, revision: playerTableRevision };
  return {
    prompt: clarifyLegacyFixture(
      chunk,
      clarifyRewardTestPrompt(chunk, d.prompt),
    ),
    solution: d.solution as string,
  };
}
export async function submitGraded(
  db: PoolClient,
  userId: string,
  chunk: string,
  id: string,
  answer: string,
  g: Grade,
) {
  const d = await getDrill(db, userId, chunk, id);
  return record(
    db,
    userId,
    chunk,
    "generated",
    d.prompt,
    answer,
    g,
    id,
    d.revision,
  );
}
async function record(
  db: PoolClient,
  userId: string,
  chunk: string,
  mode: string,
  prompt: string,
  answer: string,
  g: Grade,
  id?: string,
  revision?: string,
) {
  const {
    rows: [stats],
  } = await db.query(
    `insert into studio.progress as p(user_id,chunk_id,reps_completed,mistakes_count,competency,last_practiced_at,next_review_at)
 values($1,$2,1,$3::int,1-$3::int,now(),now()+case when $3::int=1 then interval '10 minutes' else interval '1 day' end)
 on conflict(user_id,chunk_id) do update set reps_completed=p.reps_completed+1,mistakes_count=p.mistakes_count+$3::int,
 competency=greatest(0,least(6,p.competency+1-2*$3::int)),last_practiced_at=now(),
 next_review_at=now()+case when $3::int=1 then interval '10 minutes' else interval '1 day' * power(2,least(5,p.competency)) end returning *`,
    [userId, chunk, g.passed ? 0 : 1],
  );
  const mistake = g.passed ? null : g.mistake_type || "reference mismatch";
  const {
    rows: [a],
  } = await db.query(
    "insert into studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback) values($1,$2,$3,$4,$5,$6,$7) returning id",
    [
      userId,
      chunk,
      mode,
      prompt,
      answer,
      g.passed,
      JSON.stringify({
        ...g,
        drill: id,
        mistake_type: mistake,
        ticket_revision: revision,
      }),
    ],
  );
  if (g.passed)
    await db.query(
      "update studio.deficiencies set status='resolved' where user_id=$1 and chunk_id=$2 and status<>'resolved'",
      [userId, chunk],
    );
  else
    await db.query(
      `with d as (insert into studio.deficiencies as old(user_id,chunk_id,mistake_type,severity) values($1,$2,$3,'moderate') on conflict(user_id,chunk_id,mistake_type) do update set last_seen=now(),status=case when old.status='resolved' then 'reopened' else old.status end returning id)
 insert into studio.recommendations(user_id,deficiency_id,attempt_id,advice,evidence) select $1,id,$4,$5,$6 from d`,
      [userId, chunk, mistake, a.id, g.advice, JSON.stringify(stats)],
    );
  return g;
}
export function recordExplanation(
  db: PoolClient,
  userId: string,
  chunk: string,
  answer: string,
  g: Grade,
) {
  return record(db, userId, chunk, "explain", "Explain " + chunk, answer, {
    ...g,
    mistake_type: "explanation",
  });
}
export async function recordBoss(
  db: PoolClient,
  userId: string,
  chunk: string,
  title: string,
  code: string,
  output: string,
  report: { qualified: boolean; summary: string; criteria: unknown[] },
) {
  await db.query(
    `with a as (insert into studio.attempts(user_id,chunk_id,mode,prompt,answer,terminal_output,passed,feedback) values($1,$2,'boss',$3,$4,$5,$6,$7) returning id) insert into studio.assessments(user_id,kind,subject,attempt_id,report,qualified) select $1,'boss',$3,id,$7,$6 from a`,
    [
      userId,
      chunk,
      title,
      code,
      output,
      report.qualified,
      JSON.stringify(report),
    ],
  );
}
export async function lockIn(db: PoolClient, userId: string, chunk: string) {
  await db.query(
    "insert into studio.progress(user_id,chunk_id,locked_in,next_review_at) values($1,$2,true,now()+interval '1 day') on conflict(user_id,chunk_id) do update set locked_in=true",
    [userId, chunk],
  );
}
export async function weakPrereqs(
  db: PoolClient,
  userId: string,
  ids: string[],
) {
  return (
    await db.query(
      `select chunk_id from studio.deficiencies where user_id=$1 and chunk_id=any($2::text[]) and status<>'resolved' union select chunk_id from studio.progress where user_id=$1 and chunk_id=any($2::text[]) and mistakes_count>0`,
      [userId, ids],
    )
  ).rows.map((r) => r.chunk_id as string);
}
// One insert per transaction. Postgres now() gives all rows the same exact
// timestamp, which history uses to restore the group without a new column.
export async function saveBatch(
  db: PoolClient,
  userId: string,
  chunk: string,
  drills: Parameters<typeof save>[3][],
) {
  await db.query(
    `insert into studio.drills(user_id,chunk_id,prompt,solution,model) select $1,$2,prompt,solution,model from jsonb_to_recordset($3::jsonb) as d(prompt text,solution text,model text)`,
    [userId, chunk, JSON.stringify(drills)],
  );
}
export async function chunkState(
  db: PoolClient,
  userId: string,
  chunk: string,
  title?: string,
) {
  const drills = await history(db, userId, chunk);
  const progress =
    (
      await db.query(
        "select * from studio.progress where user_id=$1 and chunk_id=$2",
        [userId, chunk],
      )
    ).rows[0] ?? null;
  const locked = (
    await db.query(
      "select chunk_id from studio.progress where user_id=$1 and locked_in",
      [userId],
    )
  ).rows.map((r) => r.chunk_id);
  // Once a boss qualifies, later practice attempts do not erase the achievement.
  const qualifiedBosses = (
    await db.query<{ subject: string }>(
      "select distinct subject from studio.assessments where user_id=$1 and kind='boss' and qualified is true",
      [userId],
    )
  ).rows.map((r) => r.subject);
  const deficiencies = (
    await db.query(
      `select d.mistake_type,d.status,(select advice from studio.recommendations r where r.user_id=d.user_id and r.deficiency_id=d.id order by created_at desc limit 1) advice from studio.deficiencies d where user_id=$1 and chunk_id=$2 and status<>'resolved'`,
      [userId, chunk],
    )
  ).rows;
  const bossAssessment = title
    ? ((
        await db.query(
          "select report,qualified,created_at from studio.assessments where user_id=$1 and kind='boss' and subject=$2 order by created_at desc limit 1",
          [userId, title],
        )
      ).rows[0] ?? null)
    : null;
  return {
    drills,
    progress,
    locked,
    qualifiedBosses,
    deficiencies,
    bossAssessment,
  };
}
