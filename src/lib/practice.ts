import type { PoolClient } from "pg";
import { grade } from "./leak-validator";
import { PracticeError } from "./instructor";
export const owner = "studio-owner";
export async function history(db: PoolClient, chunk: string) {
  const { rows } = await db.query(
    `select d.id,d.prompt,d.created_at,a.passed,a.feedback,a.answer
 from studio.drills d left join lateral (select passed,feedback,answer from studio.attempts
 where user_id=d.user_id and chunk_id=d.chunk_id and feedback->>'drill'=d.id::text order by created_at desc limit 1) a on true
 where d.user_id=$1 and d.chunk_id=$2 order by d.created_at desc limit 50`,
    [owner, chunk],
  );
  return rows;
}
export async function save(
  db: PoolClient,
  chunk: string,
  d: { prompt: string; solution: string; model: string },
) {
  await db.query(
    "insert into studio.drills(user_id,chunk_id,prompt,solution,model) values($1,$2,$3,$4,$5)",
    [owner, chunk, d.prompt, d.solution, d.model],
  );
}
export async function submit(
  db: PoolClient,
  chunk: string,
  id: string,
  answer: string,
) {
  const {
    rows: [drill],
  } = await db.query(
    "select prompt,solution from studio.drills where user_id=$1 and chunk_id=$2 and id=$3",
    [owner, chunk, id],
  );
  if (!drill) throw new PracticeError("Drill unavailable.");
  const g = grade(answer, drill.solution);
  const {
    rows: [stats],
  } = await db.query(
    `insert into studio.progress as p(user_id,chunk_id,reps_completed,mistakes_count,last_practiced_at)
 values($1,$2,1,$3,now()) on conflict(user_id,chunk_id) do update set reps_completed=p.reps_completed+1,mistakes_count=p.mistakes_count+$3,last_practiced_at=now() returning reps_completed,mistakes_count`,
    [owner, chunk, g.passed ? 0 : 1],
  );
  const advice = g.passed
    ? "Matches the reference."
    : g.hint +
      ". " +
      stats.mistakes_count +
      " misses in " +
      stats.reps_completed +
      " attempts. Review the token table and retry.";
  const {
    rows: [attempt],
  } = await db.query(
    `insert into studio.attempts(user_id,chunk_id,mode,prompt,answer,passed,feedback)
 values($1,$2,'generated',$3,$4,$5,$6) returning id`,
    [
      owner,
      chunk,
      drill.prompt,
      answer,
      g.passed,
      JSON.stringify({ drill: id, advice }),
    ],
  );
  if (!g.passed) {
    await db.query(
      `with d as (insert into studio.deficiencies as old(user_id,chunk_id,mistake_type,severity) values($1,$2,'reference mismatch','moderate')
 on conflict(user_id,chunk_id,mistake_type) do update set last_seen=now(),status=case when old.status='resolved' then 'reopened' else old.status end returning id)
 insert into studio.recommendations(user_id,deficiency_id,attempt_id,advice,evidence) select $1,id,$3,$4,$5 from d`,
      [owner, chunk, attempt.id, advice, JSON.stringify(stats)],
    );
  }
  return { passed: g.passed, advice };
}
