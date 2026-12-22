import type { Call } from "../../../lib/cost";
import { resolveFollowUp } from "../../../lib/follow-ups";
import { profiles } from "../../../lib/providers";
import { auth, allowed } from "../../../lib/auth";
import {
  chunks,
  express,
  milestones,
  plan,
  tracks,
} from "../../../content/tracks";
import { withStudent } from "../../../lib/db";
import {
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
  owner,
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
  if (!session.data?.user.emailVerified || !allowed(session.data.user.email))
    return reply({ error: "Sign in with your verified owner email." }, 401);
  const body = await req.json().catch(() => null);
  if (body?.action === "models")
    return reply({ models: profiles().map((p) => p.id) });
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
    ].includes(body?.action)
  )
    return reply({ error: "Invalid request." }, 400);
  const { action, id, model, answer, code, terminalOutput, explanation } = body;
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
        drills: await withStudent(owner, (db) => history(db, cid)),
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
              await withStudent(owner, (db) =>
                weakPrereqs(
                  db,
                  prereqs.map((c) => c.id),
                ),
              ),
              model,
              calls,
            );
      fallback = drills.some((d) => d.fallback);
      await withStudent(owner, (db) => saveBatch(db, cid, drills));
    } else if (action === "submit") {
      const d = await withStudent(owner, (db) => getDrill(db, cid, id));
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
      result = await withStudent(owner, (db) =>
        submitGraded(db, cid, id, answer, g),
      );
    } else if (action === "lock_in")
      await withStudent(owner, (db) => lockIn(db, cid));
    else if (action === "explain") {
      const g = await gradeExplanation(chunk, explanation, model, calls);
      result = await withStudent(owner, (db) =>
        recordExplanation(db, cid, explanation, g),
      );
    } else if (action === "boss") {
      const report = await verifyBoss(
        unit.title,
        unit.boss,
        plan(
          unit.chunks.map((c) => c.id),
          catalog,
        ),
        code,
        terminalOutput,
        model,
        calls,
      );
      await withStudent(owner, (db) =>
        recordBoss(db, cid, unit.title, code, terminalOutput, report),
      );
    }
    return reply({
      calls,
      fallback,
      ...result,
      ...(await withStudent(owner, (db) => chunkState(db, cid, unit.title))),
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
