import {
  applyCaisson,
  CaissonError,
  caissonView,
  parseCaissonAction,
  pilotId,
  type GradeDefense,
  type Progress,
  type ProgressMap,
} from "./caisson";
import type { PilotId } from "./caisson-types";

type Account = { subject: string; canUseAI: boolean };
type Services = {
  account: (req: Request) => Promise<Account | null>;
  load: (subject: string) => Promise<ProgressMap>;
  save: (
    subject: string,
    id: PilotId,
    version: number,
    state: Progress,
    reply: string,
    passed: boolean,
  ) => Promise<ProgressMap>;
  grade: GradeDefense;
};

async function read(req: Request) {
  const stream = req.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const part = await stream.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 20_000) {
        void stream.cancel().catch(() => {});
        return null;
      }
      body += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    stream.releaseLock();
  }
}

export async function handleCaisson(req: Request, svc: Services) {
  const reply = (body: object, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    const url = new URL(req.url);
    if (req.method === "GET") {
      const id = url.searchParams.get("q") ?? "Q01";
      if (!pilotId(id))
        return reply({ error: "This qualification is coming soon." }, 404);
      const account = await svc.account(req);
      const map = account ? await svc.load(account.subject) : {};
      return reply(caissonView(id, map, !!account));
    }
    if (req.method !== "POST")
      return reply({ error: "Method not allowed." }, 405);
    if (req.headers.get("origin") !== url.origin)
      return reply({ error: "Request origin not allowed." }, 403);
    const action = parseCaissonAction(await read(req));
    if (!action) return reply({ error: "Invalid qualification attempt." }, 400);
    const account = await svc.account(req);
    if (!account)
      return reply({ error: "Sign in to save progress and qualify." }, 401);
    const map = await svc.load(account.subject);
    const result = await applyCaisson(
      action,
      map,
      account.canUseAI ? svc.grade : undefined,
    );
    const updated = await svc.save(
      account.subject,
      action.qualificationId,
      action.version,
      result.state,
      result.reply,
      result.grade?.passed === true,
    );
    return reply({
      ...caissonView(action.qualificationId, updated, true),
      reply: result.reply,
      grade: result.grade,
    });
  } catch (error) {
    if (error instanceof CaissonError)
      return reply({ error: error.message }, error.status);
    return reply(
      {
        error:
          "The qualification could not be saved. Your last saved stage is unchanged. Try again.",
      },
      503,
    );
  }
}
