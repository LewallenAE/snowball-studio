"use client";

import { useEffect, useRef, useState } from "react";
import { lessonPlacement } from "../content/engineering-workflow";
import { FileTarget, WorkflowDetails } from "./engineering-workflow";
import { useTabDraft } from "./tab-drafts";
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
  const placement = lessonPlacement(0, id);
  const [raw, saveDraft, ready] = useTabDraft("sprint-recall", id);
  let current = 0;
  let draft = "";
  try {
    const saved = JSON.parse(raw || "null");
    if (
      saved?.syntax === syntax &&
      Number.isInteger(saved?.current) &&
      saved.current >= 0 &&
      saved.current <= steps.length &&
      typeof saved.draft === "string"
    ) {
      current = saved.current;
      draft = current === steps.length ? "" : saved.draft;
    }
  } catch {
    // Ignore an unreadable or out-of-date checkpoint.
  }
  function save(current: number, draft: string) {
    saveDraft(
      current || draft ? JSON.stringify({ current, draft, syntax }) : "",
    );
  }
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
    save(current + 1, "");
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
        {placement && <FileTarget file={placement.file} />}
        <pre
          data-sprint-reference=""
          aria-label={
            pool ? "Full openPool implementation" : "Full worked example"
          }
        >
          <code>{syntax}</code>
        </pre>
      </details>
      {placement && <WorkflowDetails placement={placement} />}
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
                  {placement && <FileTarget file={placement.file} />}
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
                      disabled={!ready}
                      value={draft}
                      onChange={(e) => {
                        save(current, e.target.value);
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
          <button type="button" className="link" onClick={() => save(0, "")}>
            Start over
          </button>
        </>
      )}
    </section>
  );
}
