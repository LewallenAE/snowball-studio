"use client";

import { useEffect, useRef } from "react";
import {
  advanceMicro,
  answerLimit,
  checkDeclaration,
  currentRep,
  demo,
  moveId,
  readMicroState,
  start,
} from "../content/rl-micro-loop";
import { useTabDraft } from "./tab-drafts";
import styles from "./rl-micro-loop.module.css";

const labels = {
  explain: "Explain",
  demonstrate: "Demonstrate",
  imitate: "Imitate",
  practice: "Practice",
  complete: "Complete",
};

export function RlMicroLoop() {
  const [saved, save, ready] = useTabDraft("rl-micro-loop", moveId);
  const state = readMicroState(saved);
  const rep = currentRep(state);
  const result =
    rep && state.checked !== null
      ? checkDeclaration(state.checked, rep.field)
      : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<string | undefined>(undefined);
  const current = state.stage + ":" + state.practiceIndex;
  useEffect(() => {
    if (previous.current && previous.current !== current)
      heading.current?.focus();
    previous.current = current;
  }, [current]);

  return (
    <section className={styles.panel} aria-label="RL micro-loop">
      <small>STEP 1 / 12 · TASK SPEC &amp; EXPLICIT CONTRACTS</small>
      <h1>Declare an expected count</h1>
      <h2 tabIndex={-1} ref={heading}>
        {labels[state.stage]}
        {state.stage === "practice"
          ? ` · Rep ${state.practiceIndex + 1} of 2`
          : ""}
      </h2>
      {!ready ? (
        <p role="status">Restoring your micro-loop…</p>
      ) : (
        <>
          {state.stage === "explain" && (
            <>
              <p>
                Inside a Pydantic model, a field name followed by{" "}
                <code>: int</code> declares a required integer field. With no
                default, whoever creates the task has to supply that count.
              </p>
              <p>
                A default count would let someone omit the target without
                noticing.
              </p>
              <button onClick={() => save(JSON.stringify(advanceMicro(state)))}>
                Show one line
              </button>
            </>
          )}
          {state.stage === "demonstrate" && (
            <>
              <figure>
                <figcaption>Worked example</figcaption>
                <pre aria-label="Worked example code">
                  <code>{demo.line}</code>
                </pre>
              </figure>
              <p>
                <code>expected_rows</code> is the name. <code>int</code> is the
                type. No <code>=</code> means no default.
              </p>
              <details>
                <summary>Show the runnable model</summary>
                <p>
                  <code>{demo.file}</code>
                </p>
                <pre>
                  <code>{demo.code}</code>
                </pre>
                <pre>
                  <code>{demo.command}</code>
                </pre>
              </details>
              <button onClick={() => save(JSON.stringify(advanceMicro(state)))}>
                Imitate this move
              </button>
            </>
          )}
          {rep && (
            <>
              <figure>
                <figcaption>Worked example</figcaption>
                <pre aria-label="Worked example code">
                  <code>{demo.line}</code>
                </pre>
              </figure>
              <p>
                <strong>{rep.label}.</strong> {rep.detail} Name it{" "}
                <code>{rep.field}</code>. Type just that line.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!state.draft.trim()) return;
                  save(JSON.stringify({ ...state, checked: state.draft }));
                }}
              >
                <label htmlFor="rl-micro-answer">
                  Your declaration inside <code>Task</code>
                </label>
                <textarea
                  id="rl-micro-answer"
                  spellCheck={false}
                  autoCapitalize="none"
                  maxLength={answerLimit}
                  rows={2}
                  value={state.draft}
                  onChange={(event) =>
                    save(
                      JSON.stringify({
                        ...state,
                        draft: event.target.value,
                        checked: null,
                      }),
                    )
                  }
                />
                <button disabled={!state.draft.trim()}>Check this rep</button>
              </form>
              <div role="status">{result?.feedback}</div>
              {result?.passed && (
                <button
                  onClick={() => save(JSON.stringify(advanceMicro(state)))}
                >
                  {state.stage === "imitate"
                    ? "Start practice"
                    : state.practiceIndex === 0
                      ? "Next practice rep"
                      : "Finish this micro-loop"}
                </button>
              )}
            </>
          )}
          {state.stage === "complete" && (
            <>
              <p>
                You practiced declaring a required count in two new scenarios.
                This micro-loop is complete; Step 1 is not yet qualified.
              </p>
              <button onClick={() => save("")}>Repeat this micro-loop</button>
            </>
          )}
        </>
      )}
    </section>
  );
}
