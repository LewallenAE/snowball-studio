"use client";

import { useEffect, useRef, useState } from "react";
import {
  mentorHistoryLimit,
  mentorQuestionLimit,
  type MentorMessage,
  type MentorMode,
  type MentorTarget,
} from "../lib/mentor-types";
import { useReceipts } from "./usage";
import { useTabDraft } from "./tab-drafts";

export function MentorChat({
  title,
  target,
  close,
  mode,
  setMode,
}: {
  title: string;
  target: MentorTarget;
  close: () => void;
  mode: MentorMode;
  setMode: (mode: MentorMode) => void;
}) {
  const transcript = useRef<HTMLDivElement>(null);
  const [draft, setDraft, draftReady] = useTabDraft(
    "mentor-question",
    JSON.stringify(target),
  );
  const [messages, setMessages] = useState<
    (MentorMessage & { model?: string })[]
  >([]);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const { record } = useReceipts();

  useEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, error]);

  async function send(question: string) {
    question = question.trim();
    if (!question || pending || !draftReady) return;
    setPending(question);
    setError("");
    try {
      const response = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          question,
          mode,
          history: messages
            .slice(-mentorHistoryLimit)
            .map(({ role, text }) => ({ role, text })),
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
        { role: "mentor", text: result.answer, model: result.model },
      ]);
      setDraft("");
    } catch {
      setError("Couldn't reach Mentor. Your question is still here.");
    } finally {
      setPending("");
    }
  }

  return (
    <div className="mentor-layout">
      <div className="mentor-top">
        <div>
          <small>ASK MENTOR</small>
          <h2>{title}</h2>
        </div>
        <button
          type="button"
          className="link"
          onClick={close}
          aria-label="Close mentor"
        >
          Close
        </button>
      </div>

      <label className="mentor-model">
        Model
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value === "deep" ? "deep" : "fast")}
          disabled={!!pending}
        >
          <option value="fast">Fast</option>
          <option value="deep">Higher Thinking</option>
        </select>
        {mode === "deep" && (
          <small>Draft + review. May take longer and use more tokens.</small>
        )}
      </label>
      <div
        ref={transcript}
        className="mentor-transcript"
        role="log"
        aria-label="Mentor conversation"
      >
        {!messages.length && (
          <>
            <p>
              Ask about this lesson, paste a line, or ask why something fails.
              This chat doesn’t grade or change your progress.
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
                  disabled={!!pending || !draftReady}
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
            disabled={!!pending || !draftReady}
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
  );
}
