import {
  applyCaisson,
  CaissonError,
  caissonView,
  parseCaissonAction,
  knownStep,
  resumeStep,
  type GradeDefense,
  type Progress,
  type ProgressMap,
} from "./caisson";

type Account = { subject: string; canUseAI: boolean };
type Services = {
  account: (req: Request) => Promise<Account | null>;
  load: (subject: string) => Promise<ProgressMap>;
  save: (
    subject: string,
    id: string,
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
      const requested = url.searchParams.get("q");
      if (requested !== null && !knownStep(requested))
        return reply({ error: "Unknown subprocess." }, 404);
      const account = await svc.account(req);
      const map = account ? await svc.load(account.subject) : {};
      return reply(
        caissonView(requested ?? resumeStep(map), map, !!account?.canUseAI),
      );
    }
    if (req.method !== "POST")
      return reply({ error: "Method not allowed." }, 405);
    if (req.headers.get("origin") !== url.origin)
      return reply({ error: "Request origin not allowed." }, 403);
    const action = parseCaissonAction(await read(req));
    if (!action) return reply({ error: "Invalid subprocess attempt." }, 400);
    const account = await svc.account(req);
    if (!account)
      return reply({ error: "Sign in to save curriculum progress." }, 401);
    if (!account.canUseAI)
      return reply(
        { error: "Structured grading is unavailable for this account." },
        403,
      );
    const map = await svc.load(account.subject);
    const result = await applyCaisson(action, map, svc.grade);
    const updated = await svc.save(
      account.subject,
      action.subprocessId,
      action.version,
      result.state,
      result.reply,
      result.grade?.passed === true,
    );
    return reply({
      ...caissonView(action.subprocessId, updated, true),
      reply: result.reply,
      grade: result.grade,
    });
  } catch (error) {
    if (error instanceof CaissonError)
      return reply({ error: error.message }, error.status);
    return reply(
      {
        error:
          "The attempt could not be saved. Your last saved tier is unchanged. Try again.",
      },
      503,
    );
  }
}
