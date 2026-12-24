import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { modules } from "../content/tracks";
import { otherFamilies, twoSum } from "../content/python-ladder";
import {
  mentorAnswerLimit,
  mentorQuestionLimit,
  type MentorMessage,
} from "./mentor-types";

export type ThreadMessage = MentorMessage & { model?: string };
export type SavedMentorThread = {
  id: string;
  title: string;
  messages: ThreadMessage[];
};
export type MentorThreadSnapshot = {
  threads: SavedMentorThread[];
  activeId: string | null;
};
export type MentorThreadEdit =
  | { action: "create" | "select" | "delete"; id: string }
  | {
      action: "append";
      id: string;
      messages: ThreadMessage[];
      requestId?: string;
    };

const maxActiveThreads = 20;
const maxMessagesPerThread = 60;
const maxScopeBytes = 1024 * 1024;
const maxRequestBytes = 80 * 1024;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const rungs = [twoSum, ...otherFamilies.map((family) => family.rungs)];

export function validMentorScope(scope: unknown): scope is string {
  if (typeof scope !== "string" || scope.length > 100) return false;
  const ticket = /^t(0|[1-9]\d*):ticket:([A-Za-z][A-Za-z0-9_-]*)$/.exec(scope);
  if (ticket)
    return !!modules
      .find((track) => track.id === Number(ticket[1]))
      ?.units.some((unit) => unit.chunks.at(-1)?.id === ticket[2]);
  const problem = /^t4:problem:(0|[1-9]\d*):(0|[1-9]\d*)$/.exec(scope);
  return !!(problem && rungs[Number(problem[1])]?.[Number(problem[2])]);
}

function parseMessages(input: unknown): ThreadMessage[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 2)
    return null;
  const messages: ThreadMessage[] = [];
  for (const [index, item] of input.entries()) {
    const role = index === 0 ? "learner" : "mentor";
    if (
      !item ||
      item.role !== role ||
      typeof item.text !== "string" ||
      item.text.includes("\0") ||
      !item.text.trim() ||
      item.text.length >
        (role === "learner" ? mentorQuestionLimit : mentorAnswerLimit) ||
      (item.model !== undefined &&
        (role !== "mentor" ||
          typeof item.model !== "string" ||
          !item.model.trim() ||
          item.model.includes("\0") ||
          item.model.length > 150))
    )
      return null;
    messages.push({
      role,
      text: item.text.trim(),
      ...(item.model === undefined ? {} : { model: item.model.trim() }),
    });
  }
  return messages;
}

function parseEdit(
  input: unknown,
): { scope: string; edit: MentorThreadEdit } | null {
  if (!input || typeof input !== "object") return null;
  const { action, scope, id, messages, requestId } = input as Record<
    string,
    unknown
  >;
  if (!validMentorScope(scope)) return null;
  if (
    action !== "create" &&
    action !== "select" &&
    action !== "delete" &&
    action !== "append"
  )
    return null;
  const key = action === "create" && id === undefined ? randomUUID() : id;
  if (typeof key !== "string" || !uuid.test(key)) return null;
  const normalized = key.toLowerCase();
  if (action !== "append") return { scope, edit: { action, id: normalized } };
  if (
    requestId !== undefined &&
    (typeof requestId !== "string" || !uuid.test(requestId))
  )
    return null;
  const turns = parseMessages(messages);
  return turns
    ? {
        scope,
        edit: {
          action,
          id: normalized,
          messages: turns,
          requestId: requestId?.toLowerCase(),
        },
      }
    : null;
}

async function readBody(req: Request): Promise<unknown> {
  if (Number(req.headers.get("content-length") ?? 0) > maxRequestBytes)
    return null;
  const stream = req.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder();
  let length = 0;
  let json = "";
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxRequestBytes) {
        void stream.cancel().catch(() => {});
        return null;
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } catch {
    return null;
  } finally {
    stream.releaseLock();
  }
}

class ThreadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function mentorThreadSnapshot(
  db: PoolClient,
  subject: string,
  scope: string,
): Promise<MentorThreadSnapshot> {
  const {
    rows: [snapshot],
  } = await db.query<MentorThreadSnapshot>(
    `SELECT (SELECT thread_id FROM studio.mentor_active_threads
              WHERE user_id = $1 AND ticket_id = $2) AS "activeId",
            COALESCE(jsonb_agg(jsonb_build_object(
              'id', t.id, 'title', t.title,
              'messages', COALESCE((
                SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                  'role', m.role, 'text', m.content, 'model', m.model
                )) ORDER BY m.position)
                FROM studio.mentor_messages m
                WHERE m.user_id = t.user_id AND m.thread_id = t.id
              ), '[]'::jsonb)
            ) ORDER BY t.updated_at DESC, t.id DESC), '[]'::jsonb) AS threads
     FROM studio.mentor_threads t WHERE t.user_id = $1 AND t.ticket_id = $2`,
    [subject, scope],
  );
  return snapshot;
}

async function selectThread(
  db: PoolClient,
  subject: string,
  scope: string,
  id: string,
) {
  await db.query(
    `INSERT INTO studio.mentor_active_threads (user_id, ticket_id, thread_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, ticket_id) DO UPDATE SET thread_id = EXCLUDED.thread_id`,
    [subject, scope, id],
  );
}

export async function editMentorThreads(
  db: PoolClient,
  subject: string,
  scope: string,
  edit: MentorThreadEdit,
) {
  // This must run inside withStudent's transaction. Serialize edits to this
  // account/ticket across tabs to preserve message order and active selection.
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
    JSON.stringify([subject, scope]),
  ]);
  const key = [subject, scope, edit.id];
  const exists = (
    await db.query(
      "SELECT 1 FROM studio.mentor_threads WHERE user_id = $1 AND ticket_id = $2 AND id = $3",
      key,
    )
  ).rowCount;
  if (edit.action === "create") {
    if (!exists) {
      const {
        rows: [existing],
      } = await db.query<{ count: number }>(
        "SELECT count(*)::integer FROM studio.mentor_threads WHERE user_id = $1 AND ticket_id = $2",
        key.slice(0, 2),
      );
      if (existing.count >= maxActiveThreads)
        throw new ThreadError(
          "Delete an old chat before starting another on this ticket.",
          409,
        );
      const inserted = await db.query(
        `INSERT INTO studio.mentor_threads (user_id, ticket_id, id) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, id) DO NOTHING`,
        key,
      );
      if (!inserted.rowCount)
        throw new ThreadError("That chat ID is already in use.", 409);
    }
    await selectThread(db, subject, scope, edit.id);
  } else {
    if (!exists) throw new ThreadError("Chat not found on this ticket.", 404);
    if (edit.action === "select") {
      await selectThread(db, subject, scope, edit.id);
    } else if (edit.action === "delete") {
      const { activeId } = (
        await db.query<{ activeId: string | null }>(
          `SELECT thread_id AS "activeId"
         FROM studio.mentor_active_threads WHERE user_id = $1 AND ticket_id = $2`,
          key.slice(0, 2),
        )
      ).rows[0] ?? { activeId: null };
      await db.query(
        "DELETE FROM studio.mentor_threads WHERE user_id = $1 AND ticket_id = $2 AND id = $3",
        key,
      );
      if (activeId === edit.id) {
        const {
          rows: [next],
        } = await db.query<{ id: string }>(
          `SELECT id FROM studio.mentor_threads WHERE user_id = $1 AND ticket_id = $2
           ORDER BY updated_at DESC, id DESC LIMIT 1`,
          key.slice(0, 2),
        );
        if (next) await selectThread(db, subject, scope, next.id);
      }
    } else if (edit.action === "append") {
      if (
        edit.requestId &&
        (
          await db.query(
            "SELECT 1 FROM studio.mentor_messages WHERE user_id = $1 AND thread_id = $2 AND request_id = $3",
            [subject, edit.id, edit.requestId],
          )
        ).rowCount
      )
        return mentorThreadSnapshot(db, subject, scope);
      const {
        rows: [current],
      } = await db.query<{ position: number; bytes: number }>(
        `SELECT COALESCE(max(m.position) FILTER (WHERE m.thread_id = $3::uuid), 0) AS position,
                COALESCE(sum(octet_length(m.content)), 0)::integer AS bytes
         FROM studio.mentor_messages m
         JOIN studio.mentor_threads t ON t.user_id = m.user_id AND t.id = m.thread_id
         WHERE t.user_id = $1 AND t.ticket_id = $2`,
        key,
      );
      if (current.position + edit.messages.length > maxMessagesPerThread)
        throw new ThreadError(
          "This chat is full. Start a new chat to keep going.",
          409,
        );
      const newBytes = edit.messages.reduce(
        (sum, m) => sum + Buffer.byteLength(m.text),
        0,
      );
      if (current.bytes + newBytes > maxScopeBytes)
        throw new ThreadError(
          "This ticket’s chat storage is full. Delete an old chat to make room.",
          409,
        );
      for (const [offset, { role, text, model }] of edit.messages.entries())
        await db.query(
          `INSERT INTO studio.mentor_messages (user_id, thread_id, position, role, content, model, request_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            subject,
            edit.id,
            current.position + offset + 1,
            role,
            text,
            model ?? null,
            offset === 0 ? (edit.requestId ?? null) : null,
          ],
        );
      const title = [...edit.messages[0].text.replace(/\s+/g, " ").trim()]
        .slice(0, 72)
        .join("");
      await db.query(
        `UPDATE studio.mentor_threads
         SET title = CASE WHEN $4::boolean THEN $5 ELSE title END,
             updated_at = clock_timestamp()
         WHERE user_id = $1 AND ticket_id = $2 AND id = $3`,
        [...key, current.position === 0, title],
      );
    }
  }
  return mentorThreadSnapshot(db, subject, scope);
}

type StudentDB = (
  subject: string,
  work: (db: PoolClient) => Promise<MentorThreadSnapshot>,
) => Promise<MentorThreadSnapshot>;

export async function handleMentorThreads(
  req: Request,
  getAccount: () => Promise<{ subject: string; canUseAI: boolean } | null>,
  withStudent: StudentDB,
) {
  const reply = (body: object, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const url = new URL(req.url);
  const origin = req.headers.get("origin");
  if (
    (req.method === "POST" && origin !== url.origin) ||
    (origin && origin !== url.origin) ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ error: "Invalid origin." }, 403);
  const signIn = () =>
    reply({ error: "Sign in with a verified email to sync chats." }, 401);
  if (!req.headers.get("cookie")) return signIn();
  try {
    const account = await getAccount();
    if (!account) return signIn();
    const { subject, canUseAI } = account;
    if (req.method === "GET") {
      const scope = url.searchParams.get("scope");
      if (!validMentorScope(scope))
        return reply({ error: "Unknown ticket." }, 400);
      const snapshot = await withStudent(subject, (db) =>
        mentorThreadSnapshot(db, subject, scope),
      );
      return reply({ ...snapshot, canUseAI });
    }
    const input = parseEdit(await readBody(req));
    if (!input) return reply({ error: "Invalid chat change." }, 400);
    const snapshot = await withStudent(subject, (db) =>
      editMentorThreads(db, subject, input.scope, input.edit),
    );
    return reply({ ...snapshot, canUseAI });
  } catch (error) {
    if (error instanceof ThreadError)
      return reply({ error: error.message }, error.status);
    return reply({ error: "Chat history is unavailable right now." }, 503);
  }
}
