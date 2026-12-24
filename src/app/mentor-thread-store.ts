import type { MentorMessage } from "../lib/mentor-types";

export type ChatMessage = MentorMessage & { model?: string };
export type ChatThread = { id: string; title: string; messages: ChatMessage[] };
export type ChatSnapshot = {
  threads: ChatThread[];
  activeId: string | null;
  canUseAI: boolean;
};
export const mentorLocationKey = "snowball.mentor.location.v1";
export const maxChatsPerTicket = 20;
export const maxChatMessages = 60;
export type MentorLocation = {
  track: number;
  unit: number;
  step: number;
  lane: "manipulation" | "interview";
  family: number;
  level: number;
};
export type ChatAction =
  | { action: "create" | "select" | "delete"; id: string }
  | {
      action: "append";
      id: string;
      messages: ChatMessage[];
      requestId?: string;
    };

export const emptyChats: ChatSnapshot = {
  threads: [],
  activeId: null,
  canUseAI: false,
};

function key(scope: string) {
  return "snowball.mentor.guest.v1." + scope;
}

export function readGuestChats(scope: string): ChatSnapshot {
  const raw = localStorage.getItem(key(scope));
  try {
    const value = JSON.parse(raw ?? "null") as Partial<ChatSnapshot> | null;
    if (!Array.isArray(value?.threads)) return emptyChats;
    const threads = value.threads.filter(
      (t) =>
        typeof t?.id === "string" &&
        typeof t.title === "string" &&
        Array.isArray(t.messages) &&
        t.messages.every(
          (entry) =>
            (entry?.role === "learner" || entry?.role === "mentor") &&
            typeof entry.text === "string",
        ),
    );
    return {
      threads,
      activeId:
        threads.find((t) => t.id === value.activeId)?.id ??
        threads[0]?.id ??
        null,
      canUseAI: false,
    };
  } catch {
    return emptyChats;
  }
}

export function changeGuestChats(
  scope: string,
  action: ChatAction,
): ChatSnapshot {
  const current = readGuestChats(scope);
  const { id } = action;
  let { threads, activeId } = current;
  if (action.action === "create") {
    if (threads.length >= maxChatsPerTicket)
      throw Error(
        "This ticket has 20 chats. Delete one before starting another.",
      );
    threads = [{ id, title: "Untitled chat", messages: [] }, ...threads];
    activeId = id;
  } else {
    const thread = threads.find((t) => t.id === id);
    if (!thread) throw Error("That chat no longer exists.");
    if (action.action === "select") activeId = id;
    if (action.action === "delete") {
      threads = threads.filter((t) => t.id !== id);
      if (activeId === id) activeId = threads[0]?.id ?? null;
    }
    if (action.action === "append") {
      if (thread.messages.length + action.messages.length > maxChatMessages)
        throw Error("This chat is full. Start a new chat to continue.");
      const title = thread.messages.length
        ? thread.title
        : action.messages[0].text.trim().replace(/\s+/g, " ").slice(0, 64);
      threads = [
        { id, title, messages: [...thread.messages, ...action.messages] },
        ...threads.filter((t) => t.id !== id),
      ];
    }
  }
  const snapshot = { threads, activeId, canUseAI: false };
  localStorage.setItem(key(scope), JSON.stringify(snapshot));
  return snapshot;
}

export async function accountChats(
  scope: string,
  action?: ChatAction,
  signal?: AbortSignal,
): Promise<ChatSnapshot> {
  const response = await fetch(
    action
      ? "/api/mentor/threads"
      : "/api/mentor/threads?scope=" + encodeURIComponent(scope),
    {
      cache: "no-store",
      signal,
      ...(action
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scope, ...action }),
          }
        : {}),
    },
  );
  const result = await response.json();
  if (!response.ok || !Array.isArray(result.threads))
    throw Error(result.error || "Couldn't load your saved chats. Try again.");
  return result;
}
