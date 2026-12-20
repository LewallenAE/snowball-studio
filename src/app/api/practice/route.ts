import { profiles } from "../../../lib/providers";
import { timingSafeEqual } from "node:crypto";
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
  const token = process.env.STUDIO_ACCESS_TOKEN;
  if (!token || token.length < 32)
    return reply(
      {
        error:
          "Private practice needs a 32+ character STUDIO_ACCESS_TOKEN on Vercel.",
      },
      503,
    );
  const expected = Buffer.from("Bearer " + token),
    actual = Buffer.from(req.headers.get("authorization") || "");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return reply({ error: "Incorrect studio password." }, 401);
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
  try {
    if (body.action === "submit")
      return reply(
        await withStudent(owner, (db) =>
          submit(db, chunk.id, body.id, body.answer),
        ),
      );
    const prior = await withStudent(owner, (db) => history(db, chunk.id));
    if (body.action === "history") return reply({ drills: prior });
    const drill = await generate(chunk, body.model);
    return reply({
      drills: await withStudent(owner, async (db) => {
        await save(db, chunk.id, drill);
        return history(db, chunk.id);
      }),
    });
  } catch (e) {
    if (e instanceof PracticeError) return reply({ error: e.message }, 422);
    const code = (e as { code?: string }).code;
    return reply(
      {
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
