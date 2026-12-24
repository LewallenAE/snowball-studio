"use client";

import { useEffect, useRef, useState } from "react";
import { checkRecallStep, sprintRecall } from "../content/sprint-recall";

export function SprintTypingPractice({
  id,
  syntax,
}: {
  id: string;
  syntax: string;
}) {
  const { kind, steps } = sprintRecall(id, syntax);
  const pool = id === "riPool";
  const [current, setCurrent] = useState(0);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);
  const complete = current === steps.length;

  useEffect(() => {
    if (moved.current) (complete ? result.current : editor.current)?.focus();
  }, [current, complete]);

  function check() {
    if (complete || !draft.trim()) return;
    const feedback = checkRecallStep(draft, steps[current].expected, kind);
    setError(feedback ?? "");
    if (feedback) return;
    moved.current = true;
    setDraft("");
    setCurrent(current + 1);
  }

  return (
    <section
      aria-label={pool ? "Open pool walkthrough" : "Build ticket walkthrough"}
      className="my-4"
    >
      <details open>
        <summary>
          {kind === "go" || kind === "yaml"
            ? "Full implementation"
            : "Full reference"}
        </summary>
        <pre
          data-sprint-reference=""
          aria-label={
            pool ? "Full openPool implementation" : "Full worked example"
          }
        >
          <code>{syntax}</code>
        </pre>
      </details>
      <h2>Build it from memory</h2>
      <p>
        Review the example above, then fold it away. Each step shows only the
        new code. Start at line 1 again in every blank editor.
      </p>
      {kind === "yaml" && (
        <p>
          Match the reference indentation so each key stays in the right block.
        </p>
      )}
      <p>
        <small>
          {current} / {steps.length} steps complete
        </small>
      </p>
      <ol className="list-none pl-0" start={steps.length > 9 ? current + 1 : 1}>
        {steps.map(({ instruction, code }, i) =>
          steps.length > 9 && i !== current ? null : (
            <li key={i} aria-current={i === current ? "step" : undefined}>
              {i === current ? (
                <article>
                  <h3>
                    <strong>Step {i + 1}.</strong> {instruction}
                  </h3>
                  <pre aria-label="New code for this step">
                    <code>{code}</code>
                  </pre>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      check();
                    }}
                  >
                    <label htmlFor="sprint-step-editor">
                      {i === 0
                        ? "Type line 1."
                        : i === steps.length - 1
                          ? pool
                            ? "Type the complete function, including the closing brace."
                            : "Type the complete worked example."
                          : `Retype Steps 1–${i + 1}, including the new code above.`}
                    </label>
                    <textarea
                      id="sprint-step-editor"
                      ref={editor}
                      aria-label={`Step ${i + 1} code`}
                      rows={Math.min(12, Math.max(3, i + 2))}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          check();
                        }
                      }}
                    />
                    <button type="submit" disabled={!draft.trim()}>
                      Check step {i + 1}
                    </button>
                    {error && <p role="alert">{error}</p>}
                  </form>
                </article>
              ) : (
                <p>
                  <strong>Step {i + 1}</strong> ·{" "}
                  {i < current ? "Complete" : "Locked"}
                </p>
              )}
            </li>
          ),
        )}
      </ol>
      {complete && (
        <>
          <p ref={result} tabIndex={-1} role="status">
            {steps.length === 1
              ? "Step complete."
              : `All ${steps.length} steps complete.`}
          </p>
          <button type="button" className="link" onClick={() => setCurrent(0)}>
            Start over
          </button>
        </>
      )}
    </section>
  );
}
