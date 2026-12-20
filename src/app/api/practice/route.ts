import type { Call } from "../../../lib/cost";
import { profiles } from "../../../lib/providers";
import { auth, allowed } from "../../../lib/auth";
import { chunks } from "../../../content/tracks";
import { withStudent } from "../../../lib/db";
import { generate, PracticeError } from "../../../lib/instructor";
import { history, save, submit, owner } from "../../../lib/practice";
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
  const chunk = chunks.find((c) => c.id === body?.chunk);
  if (!chunk || !["history", "generate", "submit"].includes(body.action))
    return reply({ error: "Invalid request." }, 400);
  if (
    body.action === "submit" &&
    (!/^[0-9a-f-]{36}$/.test(body.id) ||
      typeof body.answer !== "string" ||
      !body.answer.trim() ||
      body.answer.length > 5000)
  )
    return reply({ error: "Check your submission." }, 400);
  const calls: Call[] = [];
  try {
    if (body.action === "submit")
      return reply(
        await withStudent(owner, (db) =>
          submit(db, chunk.id, body.id, body.answer),
        ),
      );
    const prior = await withStudent(owner, (db) => history(db, chunk.id));
    if (body.action === "history") return reply({ drills: prior });
    const drill = await generate(chunk, body.model, calls);
    return reply({
      calls,
      fallback: drill.fallback,
      drills: await withStudent(owner, async (db) => {
        await save(db, chunk.id, drill);
        return history(db, chunk.id);
      }),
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
