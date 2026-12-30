import { auth, allowed } from "../../../lib/auth";
import { profiles } from "../../../lib/providers";
import { groupGraders } from "../../../lib/grading-models";
import { ask } from "../../../lib/instructor";
import { lessons, prompt, speaker, type Turn } from "../../../lib/coaches";

export const runtime = "nodejs";
export const maxDuration = 45;
const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function owner(req: Request) {
  if (
    !req.headers.get("cookie") ||
    !process.env.NEON_AUTH_BASE_URL ||
    !process.env.NEON_AUTH_COOKIE_SECRET
  )
    return false;
  const user = (await auth().getSession()).data?.user;
  return user?.emailVerified && allowed(user.email);
}
const options = () =>
  groupGraders(
    profiles(true)
      .filter((p) => p.provider === "openai" || p.provider === "gemini")
      .map((p) => p.id),
  ).flatMap((g) => g.models.map((m) => ({ id: m.id, label: m.label })));
export async function GET(req: Request) {
  try {
    if (await owner(req)) return reply({ models: options() });
  } catch {}
  return reply(
    {
      error:
        "Sign in as the studio owner to use hosted models. You can always use your chats.",
    },
    401,
  );
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return reply({ error: "Invalid origin." }, 403);
  const size = Number(req.headers.get("content-length"));
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 120000 ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({ error: "Check the size of the answer." }, 400);
  try {
    if (!(await owner(req)))
      return reply({ error: "Sign in as the studio owner." }, 401);
    const body = await req.json().catch(() => null);
    const { day, count, recent, model, confirmApi } = body ?? {};
    if (
      confirmApi !== true ||
      !Number.isSafeInteger(day) ||
      !lessons[day] ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      speaker(count) === "learner" ||
      !Array.isArray(recent) ||
      recent.length !== Math.min(count, 8) ||
      !recent.every(
        (t, i) =>
          t?.who === speaker(count - recent.length + i) &&
          typeof t.text === "string" &&
          t.text.trim() &&
          t.text.length <= 6000,
      ) ||
      !options().some(
        (m) => m.id === model && m.id.startsWith(speaker(count) + "/"),
      )
    )
      return reply(
        { error: "Check the current turn and selected model." },
        400,
      );
    const history = recent.map(({ who, text }: Turn) => ({ who, text }));
    const { data } = await ask(prompt(day, count, history), model, false, [], {
      system:
        "You are an interview coach. Put your entire reply into the answer field of the JSON object.",
      schema: {
        type: "object",
        properties: { answer: { type: "string" } },
        required: ["answer"],
        additionalProperties: false,
      },
      maxTokens: 1600,
      grading: true,
      strictJson: true,
    });
    if (
      typeof data?.answer !== "string" ||
      !data.answer.trim() ||
      data.answer.length > 6000
    )
      throw Error();
    return reply({ answer: data.answer.trim() });
  } catch {
    return reply(
      {
        error:
          "Coach unavailable. Check the model and quota, or continue in your chats. No automatic retry.",
      },
      503,
    );
  }
}
