import { auth } from "../../../lib/auth";
import { learnerAccount } from "../../../lib/accounts";
import { CaissonError } from "../../../lib/caisson";
import { gradeCaissonDefense } from "../../../lib/caisson-grade";
import {
  actTraining,
  initialTraining,
  parseTraining,
  trainingView,
  trainingSameOrigin,
} from "../../../lib/rl-training";
import { profile } from "../../../lib/providers";
import type { TrainingState } from "../../../lib/rl-training-types";
import { trainingStore } from "../../../lib/rl-training-store";

export const runtime = "nodejs";
export const maxDuration = 45;
const limit = 36_000;
const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

async function account(req: Request) {
  if (
    !req.headers.has("cookie") ||
    !process.env.NEON_AUTH_BASE_URL ||
    !process.env.NEON_AUTH_COOKIE_SECRET
  )
    return null;
  return learnerAccount((await auth().getSession()).data?.user);
}

async function readAction(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  let bytes = 0,
    value = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const piece = await reader.read();
      if (piece.done) break;
      bytes += piece.value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        return null;
      }
      value += decoder.decode(piece.value, { stream: true });
    }
    return JSON.parse(value + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function guestState(raw: unknown, version: number): TrainingState | null {
  if (!raw || typeof raw !== "object") return null;
  const state = raw as Record<string, unknown>;
  const moves = trainingView(initialTraining, false, false).moves;
  const phase = state.phase;
  if (
    phase !== "explain" &&
    phase !== "demonstrate" &&
    phase !== "imitate" &&
    phase !== "practice" &&
    phase !== "cold"
  )
    return null;
  if (
    typeof state.move !== "number" ||
    !Number.isInteger(state.move) ||
    state.move < 1 ||
    state.move > moves ||
    (state.rep !== 0 && state.rep !== 1) ||
    version > 10000
  )
    return null;
  // Guest state is never accepted as tracked progress and cannot reach Step 2.
  return {
    ...initialTraining,
    phase,
    move: state.move - 1,
    rep: state.rep,
    version,
  };
}

async function serve(req: Request) {
  try {
    if (req.method === "POST" && !trainingSameOrigin(req)) {
      return reply({ error: "Request origin not allowed." }, 403);
    }
    const user = await account(req);
    let canReview = false;
    if (user?.canUseAI) {
      try {
        profile();
        canReview = true;
      } catch {
        /* A preview may not have configured a provider. */
      }
    }
    const state = user
      ? await trainingStore.load(user.subject)
      : initialTraining;
    if (req.method === "GET")
      return reply(trainingView(state, !!user, canReview));
    const raw = await readAction(req);
    const input = parseTraining(raw);
    if (!input) return reply({ error: "Invalid training attempt." }, 400);
    if (!user) {
      const guest = guestState(
        (raw as Record<string, unknown>).guest,
        input.version,
      );
      if (!guest)
        return reply(
          { error: "Start the guest micro-reps from the first page." },
          400,
        );
      if (guest.phase === "cold")
        return reply(
          { error: "Sign in with structured review enabled to qualify." },
          401,
        );
      const result = await actTraining(
        guest,
        input,
        false,
        gradeCaissonDefense,
      );
      return reply(trainingView(result.state, false, false));
    }
    const result = await actTraining(
      state,
      input,
      canReview,
      gradeCaissonDefense,
    );
    await trainingStore.save(
      user.subject,
      input.version,
      result.state,
      input.answer,
      result.passed,
    );
    return reply(trainingView(result.state, true, canReview));
  } catch (error) {
    return error instanceof CaissonError
      ? reply({ error: error.message }, error.status)
      : reply(
          {
            error:
              "Training could not save this attempt. Your stage is unchanged.",
          },
          503,
        );
  }
}
export const GET = serve;
export const POST = serve;
