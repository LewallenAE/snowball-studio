"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  mentorHistoryLimit,
  mentorQuestionLimit,
  type MentorMessage,
  type MentorTarget,
} from "../lib/mentor-types";
import { useReceipts } from "./usage";

export function AskMentor({
  title,
  target,
}: {
  title: string;
  target: MentorTarget;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<MentorMessage[]>([]);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const { record } = useReceipts();

  useEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, error]);

  async function send(question: string) {
    question = question.trim();
    if (!question || pending) return;
    setPending(question);
    setError("");
    try {
      const response = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          question,
          history: messages.slice(-mentorHistoryLimit),
        }),
      });
      const result = await response.json();
      if (Array.isArray(result.calls) && result.calls.length)
        record("Ask Mentor", result.calls);
      if (!response.ok || typeof result.answer !== "string") {
        setError(result.error || "Mentor couldn't answer. Try again.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        { role: "learner", text: question },
        { role: "mentor", text: result.answer },
      ]);
      setDraft("");
    } catch {
      setError("Couldn't reach Mentor. Your question is still here.");
    } finally {
      setPending("");
    }
  }

  return (
    <>
      <button
        type="button"
        className="mentor-trigger"
        onClick={() => dialog.current?.showModal()}
      >
        Ask Mentor
      </button>
      <dialog ref={dialog} className="mentor-panel" aria-labelledby={labelId}>
        <div className="mentor-layout">
          <div className="mentor-top">
            <div>
              <small>ASK MENTOR</small>
              <h2 id={labelId}>{title}</h2>
            </div>
            <button
              type="button"
              className="link"
              onClick={() => dialog.current?.close()}
              aria-label="Close mentor"
            >
              Close
            </button>
          </div>

          <div
            ref={transcript}
            className="mentor-transcript"
            role="log"
            aria-label="Mentor conversation"
          >
            {!messages.length && (
              <>
                <p>
                  Ask about this lesson, paste a line, or ask why something
                  fails. This chat doesn’t grade or change your progress.
                </p>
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
                      disabled={!!pending}
                      onClick={() => {
                        setDraft(question);
                        void send(question);
                      }}
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </>
            )}
            {messages.map(({ role, text }, i) => (
              <div className="mentor-turn" key={i}>
                <small>{role === "learner" ? "YOU" : "MENTOR"}</small>
                <p>{text}</p>
              </div>
            ))}
            {pending && (
              <div className="mentor-turn">
                <small>YOU</small>
                <p>{pending}</p>
              </div>
            )}
            {pending && <p role="status">Mentor is working on it…</p>}
            {error && <p role="alert">{error}</p>}
          </div>

          <form
            className="mentor-form"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <label>
              Your question
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={!!pending}
                maxLength={mentorQuestionLimit}
                placeholder="What does the semicolon in this if statement do?"
              />
            </label>
            <div className="mentor-submit">
              <button type="submit" disabled={!!pending || !draft.trim()}>
                Ask
              </button>
              <small>Temporary chat · uses the studio’s AI provider</small>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
