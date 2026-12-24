"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  mentorHistoryLimit,
  mentorQuestionLimit,
  type MentorMode,
  type MentorTarget,
} from "../lib/mentor-types";
import {
  accountChats,
  changeGuestChats,
  readGuestChats,
  maxChatsPerTicket,
  maxChatMessages,
  type ChatAction,
  type ChatMessage,
  type ChatSnapshot,
} from "./mentor-thread-store";
import { useReceipts } from "./usage";
import "./mentor-threads.css";

function messageFor(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Couldn't save this chat. Try again.";
}

export function MentorChat({
  title,
  target,
  scope,
  enabled,
  account,
  close,
  mode,
  setMode,
}: {
  title: string;
  target: MentorTarget;
  scope: string;
  enabled: boolean;
  account: boolean;
  close: () => void;
  mode: MentorMode;
  setMode: (mode: MentorMode) => void;
}) {
  const headingId = useId();
  const transcript = useRef<HTMLDivElement>(null);
  const versions = useRef<Record<string, number>>({});
  const activeOps = useRef(new Set<string>());
  const [snapshots, setSnapshots] = useState<Record<string, ChatSnapshot>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [work, setWork] = useState<Record<string, string | null>>({});
  const [unsaved, setUnsaved] = useState<
    Record<
      string,
      { id: string; messages: ChatMessage[]; requestId: string } | null
    >
  >({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const { record } = useReceipts();

  const snapshot = snapshots[scope];
  const thread = snapshot?.threads.find(({ id }) => id === snapshot.activeId);
  const messages = thread?.messages ?? [];
  const draftKey = scope + "/" + (thread?.id ?? "new");
  const draft = drafts[draftKey] ?? "";
  const busy = work[scope] !== null && work[scope] !== undefined;
  const pending = work[scope] ?? "";
  const error = errors[scope] ?? "";
  const failedWrite = unsaved[scope];
  const canUseAI = snapshot?.canUseAI === true;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const version = versions.current[scope] ?? 0;
    setDeleteId(null);
    setErrors((prev) => ({ ...prev, [scope]: "" }));
    async function load() {
      try {
        const data = account
          ? await accountChats(scope, undefined, controller.signal)
          : readGuestChats(scope);
        if (
          !controller.signal.aborted &&
          (versions.current[scope] ?? 0) === version
        )
          setSnapshots((prev) => ({ ...prev, [scope]: data }));
      } catch (error) {
        if (
          !controller.signal.aborted &&
          (versions.current[scope] ?? 0) === version
        )
          setErrors((prev) => ({ ...prev, [scope]: messageFor(error) }));
      }
    }
    void load();
    return () => controller.abort();
  }, [account, enabled, retry, scope]);

  useEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread, pending, error]);

  function writeDraft(key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [key]: value }));
  }

  async function mutate(action: ChatAction) {
    const data = account
      ? await accountChats(scope, action)
      : changeGuestChats(scope, action);
    versions.current[scope] = (versions.current[scope] ?? 0) + 1;
    setSnapshots((prev) => ({ ...prev, [scope]: data }));
    return data;
  }

  async function run(task: () => Promise<void>, question = "") {
    if (!snapshot || activeOps.current.has(scope)) return;
    activeOps.current.add(scope);
    versions.current[scope] = (versions.current[scope] ?? 0) + 1;
    setWork((prev) => ({ ...prev, [scope]: question }));
    setErrors((prev) => ({ ...prev, [scope]: "" }));
    try {
      await task();
    } catch (error) {
      setErrors((prev) => ({ ...prev, [scope]: messageFor(error) }));
    } finally {
      activeOps.current.delete(scope);
      setWork((prev) => ({ ...prev, [scope]: null }));
    }
  }

  function send(question: string) {
    question = question.trim();
    if (!question || !snapshot || failedWrite) return;
    void run(async () => {
      if (!thread && snapshot.threads.length >= maxChatsPerTicket)
        throw Error(
          "This ticket has 20 chats. Delete one before starting another.",
        );
      if (messages.length + (canUseAI ? 2 : 1) > maxChatMessages)
        throw Error("This chat is full. Start a new chat to continue.");

      let id = thread?.id;
      if (!id) {
        id = crypto.randomUUID();
        await mutate({ action: "create", id });
        writeDraft(scope + "/" + id, question);
        writeDraft(draftKey, "");
      }
      const additions: ChatMessage[] = [{ role: "learner", text: question }];
      if (canUseAI) {
        const history = messages
          .flatMap((entry, i) =>
            entry.role === "mentor" && messages[i - 1]?.role === "learner"
              ? [messages[i - 1], entry]
              : [],
          )
          .slice(-mentorHistoryLimit)
          .map(({ role, text }) => ({ role, text }));
        const response = await fetch("/api/mentor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target, question, mode, history }),
        });
        const result = await response.json();
        if (Array.isArray(result.calls) && result.calls.length)
          record("Ask Mentor", result.calls);
        if (!response.ok || typeof result.answer !== "string")
          throw Error(
            result.error ||
              "Mentor couldn't answer. Your question is still here.",
          );
        additions.push({
          role: "mentor",
          text: result.answer,
          model: result.model,
        });
      }
      const requestId = crypto.randomUUID();
      try {
        await mutate({ action: "append", id, messages: additions, requestId });
      } catch (error) {
        if (canUseAI)
          setUnsaved((prev) => ({
            ...prev,
            [scope]: { id, messages: additions, requestId },
          }));
        throw error;
      }
      writeDraft(scope + "/" + id, "");
    }, question);
  }

  return (
    <div className="mentor-layout">
      <div className="mentor-top">
        <div>
          <small>ASK MENTOR</small>
          <h2 id={headingId}>{title}</h2>
        </div>
        <div className="mentor-thread-actions">
          <button
            type="button"
            className="link"
            disabled={!snapshot || busy || !!failedWrite}
            onClick={() =>
              void run(async () => {
                await mutate({ action: "create", id: crypto.randomUUID() });
                setDeleteId(null);
              })
            }
          >
            + New chat
          </button>
          <button
            type="button"
            className="link"
            onClick={close}
            aria-label="Close mentor"
          >
            Close
          </button>
        </div>
      </div>

      {snapshot ? (
        <div className="mentor-threadbar">
          <label>
            Chats for this ticket
            <select
              value={thread?.id ?? ""}
              disabled={!snapshot.threads.length || busy || !!failedWrite}
              onChange={(e) => {
                const id = e.target.value;
                setDeleteId(null);
                void run(async () => {
                  await mutate({ action: "select", id });
                });
              }}
            >
              {!snapshot.threads.length && (
                <option value="">No saved chats yet</option>
              )}
              {snapshot.threads.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {thread && (
            <div className="mentor-thread-actions">
              {deleteId === thread.id ? (
                <>
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await mutate({ action: "delete", id: thread.id });
                        writeDraft(draftKey, "");
                        setDeleteId(null);
                      })
                    }
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => setDeleteId(null)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="link"
                  disabled={busy || !!failedWrite}
                  onClick={() => setDeleteId(thread.id)}
                >
                  Delete chat
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="mentor-chat-notice" role={error ? "alert" : "status"}>
          {error || "Loading chats…"}
          {error && (
            <button
              type="button"
              className="link"
              onClick={() => setRetry((n) => n + 1)}
            >
              Retry
            </button>
          )}
        </p>
      )}

      {canUseAI && (
        <label className="mentor-model">
          Model
          <select
            value={mode}
            onChange={(e) =>
              setMode(e.target.value === "deep" ? "deep" : "fast")
            }
            disabled={busy}
          >
            <option value="fast">Fast</option>
            <option value="deep">Higher Thinking</option>
          </select>
          {mode === "deep" && (
            <small>Draft + review. May take longer and use more tokens.</small>
          )}
        </label>
      )}
      <div
        ref={transcript}
        className="mentor-transcript"
        role="log"
        aria-label="Mentor conversation"
      >
        {snapshot && !messages.length && (
          <>
            <p>
              {canUseAI
                ? "Ask about this lesson or paste a line of code. Mentor doesn’t grade or change your progress."
                : account
                  ? "Save questions to revisit later. Hosted AI is reserved for the studio owner."
                  : "Save questions on this device. Hosted AI isn’t available while signed out."}
            </p>
            {canUseAI && (
              <div className="mentor-prompts">
                {(target.kind === "lesson"
                  ? [
                      "Walk through the example line by line.",
                      "What fails if I get this wrong, and why?",
                    ]
                  : [
                      "Give me a small hint without revealing the solution.",
                      "What should I understand before I start?",
                    ]
                ).map((question) => (
                  <button
                    key={question}
                    type="button"
                    className="link"
                    disabled={busy || !!failedWrite}
                    onClick={() => {
                      writeDraft(draftKey, question);
                      send(question);
                    }}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {messages.map(({ role, text, model }, i) => (
          <div className="mentor-turn" key={i}>
            <small>
              {role === "learner"
                ? "YOU"
                : model
                  ? "MENTOR · " + model
                  : "MENTOR"}
            </small>
            <p>{text}</p>
          </div>
        ))}
        {pending && canUseAI && (
          <div className="mentor-turn">
            <small>YOU</small>
            <p>{pending}</p>
          </div>
        )}
        {pending && (
          <p role="status">
            {canUseAI ? "Mentor is working on it…" : "Saving…"}
          </p>
        )}
        {snapshot && error && <p role="alert">{error}</p>}
        {failedWrite && (
          <div className="mentor-turn">
            <small>UNSAVED ANSWER</small>
            <p>{failedWrite.messages[1]?.text}</p>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await mutate({ action: "append", ...failedWrite });
                  setUnsaved((prev) => ({ ...prev, [scope]: null }));
                  writeDraft(scope + "/" + failedWrite.id, "");
                })
              }
            >
              Retry saving
            </button>
          </div>
        )}
      </div>

      <form
        className="mentor-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <label>
          Your question
          <textarea
            value={draft}
            onChange={(e) => writeDraft(draftKey, e.target.value)}
            disabled={!snapshot || busy || !!failedWrite}
            maxLength={mentorQuestionLimit}
            placeholder="What does this line do?"
          />
        </label>
        <div className="mentor-submit">
          <button
            type="submit"
            disabled={!snapshot || busy || !draft.trim() || !!failedWrite}
          >
            {canUseAI ? "Ask" : "Save question"}
          </button>
          <small>
            {account ? "Saved to your account" : "Saved on this device"}
          </small>
        </div>
      </form>
    </div>
  );
}
