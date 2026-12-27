import { validScenario } from "../../../lib/backend-reps";
import { groupGraders } from "../../../lib/grading-models";
import { gradeEvidence } from "../../../lib/grade-evidence";
import { generateDsa, reviewDsa } from "../../../lib/dsa-boss";
import { concepts } from "../../dsa-data";
import { redactBossOutput } from "../../../lib/boss-evidence";
import type { Call } from "../../../lib/cost";
import { resolveFollowUp } from "../../../lib/follow-ups";
import { profiles } from "../../../lib/providers";
import { auth } from "../../../lib/auth";
import { learnerAccount } from "../../../lib/accounts";
import {
  chunks,
  express,
  milestones,
  plan,
  tracks,
} from "../../../content/tracks";
import { withStudent } from "../../../lib/db";
import {
  ask,
  generate,
  generateSnowballBatch,
  gradeSnowball,
  gradeExplanation,
  gradeFollowUp,
  verifyBoss,
  PracticeError,
} from "../../../lib/instructor";
import {
  history,
  saveBatch,
  submitGraded,
  chunkState,
  weakPrereqs,
  lockIn,
  recordExplanation,
  recordBoss,
  getDrill,
} from "../../../lib/practice";
export const runtime = "nodejs";
export const maxDuration = 60;
function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  if (!req.headers.get("cookie"))
    return reply({ error: "Sign in first." }, 401);
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return reply({ error: "Invalid origin." }, 403);
  const session = await auth().getSession();
  const account = learnerAccount(session.data?.user);
  if (!account) return reply({ error: "Sign in with a verified email." }, 401);
  const { subject, canUseAI } = account;
  const body = await req.json().catch(() => null);
  if (body?.action === "grading_models")
    return reply({
      groups: canUseAI ? groupGraders(profiles(true).map(p=>p.id)) : [],
      canUseAI,
    });
  if (body?.action === "models")
    return reply({
      models: canUseAI ? profiles().map((p) => p.id) : [],
      canUseAI,
    });
  if (body?.action === "backend_spec") {
    if (!canUseAI) return reply({error:"AI generation requires owner access."},403);
    if (!profiles().some(p=>p.id===body.model)) return reply({error:"Select an available model."},400);
    const fields = ["entity","metric","action","initial","final"];
    const properties = Object.fromEntries(fields.map(key=>[key,{type:"string"}]));
    try {
      const {data} = await ask("Create a fresh workflow for " + ["logistics","finance","computing","publishing","manufacturing","travel","healthcare","procurement"][Math.floor(Math.random()*8)], body.model,false,[],{
        system:"Return JSON only. Design a realistic business record. entity is one singular capitalized word. metric is a plural count field. action is a verb method. initial and final are distinct states before and after the action. Use distinct short lowercase Python identifiers for all except entity and limit. limit is a realistic integer maximum for the metric between 2 and 1000000. Avoid Python keywords.",
        schema:{type:"object",properties:{...properties,limit:{type:"integer"}},required:[...fields,"limit"],additionalProperties:false},
        maxTokens:700
      });
      if (validScenario(data)) {
        const {entity,metric,action,initial,final,limit}=data;
        return reply({scenario:{entity,metric,action,initial,final,limit}});
      }
    } catch { return reply({error:"Generation failed. Try another model or use Next spec."},503); }
    return reply({error:"The generated workflow was invalid. Try again or use Next spec."},422);
  }
  if (body?.action === "grade_evidence") {
    if (!canUseAI) return reply({error:"AI grading requires the studio owner account."},403);
    try {
      return reply(await gradeEvidence(body.topic,body.evidence,body.model));
    } catch(error) {
      return error instanceof PracticeError
        ? reply({error:error.message},422)
        : reply({error:"The grader is unavailable. Try again."},503);
    }
  }
  const catalog = body?.sprint === true ? express : chunks;
  const units =
    body?.sprint === true ? milestones : tracks.flatMap((t) => t.units);
  const chunk = catalog.find((c) => c.id === body?.chunk);
  const unit = units.find((u) => chunk && u.chunks.includes(chunk));
  if (
    !chunk ||
    !unit ||
    ![
      "history",
      "state",
      "generate",
      "generate_batch",
      "lock_in",
      "submit",
      "explain",
      "follow_up",
      "boss",
      "dsa_generate",
      "dsa_review",
    ].includes(body?.action)
  )
    return reply({ error: "Invalid request." }, 400);
  const { action, id, model, answer, code, terminalOutput, explanation } = body;
  if (!canUseAI && !["history", "state", "lock_in"].includes(action))
    return reply(
      {
        error:
          "Hosted AI practice is reserved for the studio owner. The lessons and local checks are available to everyone.",
      },
      403,
    );
  const valid = (v: unknown, n: number) =>
    typeof v === "string" && v.trim() && v.length <= n;
  if (
    (model != null && !valid(model, 150)) ||
    (action === "submit" &&
      (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ||
        !valid(answer, 12000))) ||
    (action === "boss" &&
      (!valid(code, 60000) || !valid(terminalOutput, 30000))) ||
    (action === "explain" && !valid(explanation, 2000)) ||
    (action === "follow_up" && !valid(answer, 2000))
  )
    return reply({ error: "Check your submission." }, 400);
  const calls: Call[] = [];
  const cid = chunk.id;
  try {
    if(action==="dsa_generate" || action==="dsa_review") {
      const dsa=tracks.find(t=>t.id===4);
      if(!dsa?.units.includes(unit) || body.sprint || unit.chunks.at(-1)?.id!==cid)
        return reply({error:"Select a DSA unit."},400);
      if(action==="dsa_generate") {
        const titles=unit.chunks.map(c=>concepts[c.id].title);
        const challenge=await generateDsa(subject,unit.title,titles,body.difficulty,model,calls);
        return reply({challenge,calls});
      }
      if(!valid(code,16000)||!["python","javascript"].includes(body.language) ||
          !body.challenge || JSON.stringify(body.challenge).length>35000)
        return reply({error:"Invalid solution."},400);
      const report=await reviewDsa(subject,unit.title,body.challenge,body.language,code,model,calls);
      await withStudent(subject,db=>recordBoss(db,subject,cid,unit.title,code,
        JSON.stringify({language:body.language,task:body.challenge.problem,examples:body.challenge.cases}),report));
      return reply({report,calls});
    }
    // Optional interview practice is independent of persisted progress and boss reviews.
    if (action === "follow_up") {
      const prompt = resolveFollowUp(chunk, unit, body.selector);
      if (!prompt) return reply({ error: "Unknown interview follow-up." }, 400);
      const result = await gradeFollowUp(
        prompt.question,
        prompt.reference,
        answer,
        model,
        calls,
      );
      return reply({ ...result, calls });
    }
    const prereqs = plan([cid], catalog).slice(0, -1);
    if (action === "history")
      return reply({
        drills: await withStudent(subject, (db) => history(db, subject, cid)),
      });
    let result = {};
    let fallback = false;
    if (action === "generate_batch" || action === "generate") {
      const drills =
        action === "generate"
          ? [await generate(chunk, model, calls)]
          : await generateSnowballBatch(
              chunk,
              prereqs,
              await withStudent(subject, (db) =>
                weakPrereqs(
                  db,
                  subject,
                  prereqs.map((c) => c.id),
                ),
              ),
              model,
              calls,
            );
      fallback = drills.some((d) => d.fallback);
      await withStudent(subject, (db) => saveBatch(db, subject, cid, drills));
    } else if (action === "submit") {
      const d = await withStudent(subject, (db) =>
        getDrill(db, subject, cid, id),
      );
      const scope = [
        chunk,
        ...prereqs.filter((c) => d.prompt.includes(c.name)),
      ];
      const g = await gradeSnowball(
        scope,
        d.prompt,
        d.solution,
        answer,
        model,
        calls,
      );
      result = await withStudent(subject, (db) =>
        submitGraded(db, subject, cid, id, answer, g),
      );
    } else if (action === "lock_in")
      await withStudent(subject, (db) => lockIn(db, subject, cid));
    else if (action === "explain") {
      const g = await gradeExplanation(chunk, explanation, model, calls);
      result = await withStudent(subject, (db) =>
        recordExplanation(db, subject, cid, explanation, g),
      );
    } else if (action === "boss") {
      const safeTerminalOutput = redactBossOutput(terminalOutput);
      const report = await verifyBoss(
        unit.title,
        unit.boss,
        code,
        safeTerminalOutput,
        model,
        calls,
      );
      await withStudent(subject, (db) =>
        recordBoss(
          db,
          subject,
          cid,
          unit.title,
          code,
          safeTerminalOutput,
          report,
        ),
      );
    }
    return reply({
      calls,
      fallback,
      canUseAI,
      ...result,
      ...(await withStudent(subject, (db) =>
        chunkState(db, subject, cid, unit.title),
      )),
    });
  } catch (e) {
    if (e instanceof PracticeError)
      return reply({ calls, error: e.message }, 422);
    const code = (e as { code?: string }).code;
    return reply(
      {
        calls,
        error:
          code === "42P01"
            ? "Apply db/001.sql if needed, then db/002.sql in Neon."
            : code === "42501"
              ? "Check Neon role permissions."
              : "Request failed. Check database health and provider connectivity.",
      },
      503,
    );
  }
}
