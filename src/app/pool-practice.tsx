"use client";

import { useEffect, useRef, useState } from "react";
import { checkPoolStep, poolWalkthrough } from "../content/pool-walkthrough";

export function PoolPractice({ syntax }: { syntax: string }) {
  const steps = poolWalkthrough(syntax);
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
    const feedback = checkPoolStep(draft, steps[current].expected);
    setError(feedback ?? "");
    if (feedback) return;
    moved.current = true;
    setDraft("");
    setCurrent(current + 1);
  }

  return (
    <section aria-label="Open pool walkthrough" className="my-4">
      <details open>
        <summary>Full implementation</summary>
        <pre aria-label="Full openPool implementation">
          <code>{syntax}</code>
        </pre>
      </details>
      <h2>Build it from memory</h2>
      <p>
        Review the full function above, then fold it away. Each step shows only
        the new code. Start at line 1 again in every blank editor.
      </p>
      <ol className="list-none pl-0">
        {steps.map(({ instruction, code }, i) => (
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
                  <label htmlFor="pool-step-editor">
                    {i === 0
                      ? "Type line 1."
                      : i === steps.length - 1
                        ? "Type the complete function, including the closing brace."
                        : `Type lines 1–${i + 1}, including the line above.`}
                  </label>
                  <textarea
                    id="pool-step-editor"
                    ref={editor}
                    aria-label={`Step ${i + 1} code`}
                    rows={Math.max(3, i + 2)}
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
        ))}
      </ol>
      {complete && (
        <>
          <p ref={result} tabIndex={-1} role="status">
            All 7 steps complete. You typed the full function from memory.
          </p>
          <button type="button" className="link" onClick={() => setCurrent(0)}>
            Start over
          </button>
        </>
      )}
    </section>
  );
}
