"use client";
import { useState } from "react";
import type { FollowUpSelector } from "../lib/follow-ups";
import { useTabDraft } from "./tab-drafts";
import { useReceipts } from "./usage";

export function FollowUp({
  chunk,
  sprint,
  question,
  selector,
}: {
  chunk: string;
  sprint: boolean;
  question: string;
  selector: FollowUpSelector;
}) {
  const [answer, setAnswer, ready] = useTabDraft(
    "follow-up",
    sprint ? 1 : 0,
    chunk,
    JSON.stringify(selector),
    question,
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    advice: string;
    graded_by: string;
  }>();
  const [error, setError] = useState("");
  const { record } = useReceipts();
  async function submit() {
    if (busy || !answer.trim()) return;
    setBusy(true);
    setFeedback(undefined);
    setError("");
    try {
      const response = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "follow_up",
          chunk,
          sprint,
          selector,
          answer,
        }),
      });
      const result = await response.json();
      if (result.calls?.length) record("Interview follow-up", result.calls);
      if (!response.ok) {
        setError(result.error || "Unable to grade. Try again.");
        return;
      }
      if (
        typeof result.passed !== "boolean" ||
        typeof result.advice !== "string"
      ) {
        setError("The grader returned an incomplete response. Retry.");
        return;
      }
      setFeedback(result);
    } catch {
      setError("Request interrupted. Your answer is still here; try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <p>{question}</p>
      <details>
        <summary>Practice answer with AI</summary>
        <label>
          Explain in 2–3 sentences
          <textarea
            aria-label={"Answer: " + question}
            maxLength={2000}
            rows={3}
            disabled={busy || !ready}
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              setFeedback(undefined);
              setError("");
            }}
          />
        </label>
        <button
          type="button"
          disabled={busy || !answer.trim()}
          onClick={submit}
        >
          {busy ? "Grading…" : "Grade interview answer"}
        </button>
        <small className="mt-2 block text-center">
          Uses the configured default AI model. Optional; does not change drill
          progress.
        </small>
        {feedback && (
          <p role="status">
            <strong>{feedback.passed ? "Passed" : "Retry"} · </strong>
            {feedback.advice}
            <small>Graded by {feedback.graded_by}</small>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </details>
    </div>
  );
}
