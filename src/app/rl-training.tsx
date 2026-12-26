"use client";
import { useEffect, useRef, useState } from "react";
import type { TrainingView } from "../lib/rl-training-types";
import { useTabDraft } from "./tab-drafts";
import styles from "./rl-micro-loop.module.css";

const labels = {
  explain: "Explain",
  demonstrate: "Demonstrate",
  imitate: "Imitate",
  practice: "Practice",
  cold: "Cold build",
  defense: "Interview defense",
  complete: "Qualified",
};

export function RlTraining({ sessionKey }: { sessionKey: string | null }) {
  const [view, setView] = useState<TrainingView>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [guestView, saveGuestView, guestReady] = useTabDraft(
    "rl-training-functions-guest-view",
  );
  const guestRestore = useRef("");
  guestRestore.current = guestView;
  const [draft, saveDraft, ready] = useTabDraft(
    "rl-training-functions",
    view?.step ?? 0,
    view?.move ?? 0,
    view?.phase ?? "load",
    view?.rep ?? 0,
    view?.variant ?? 0,
  );
  const live = useRef(false);
  const sending = useRef(false);
  useEffect(() => {
    if (!guestReady) return;
    const controller = new AbortController();
    live.current = true;
    setView(undefined);
    setError("");
    fetch("/api/rl-training", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok)
          throw Error(payload.error ?? "Training could not load.");
        if (!controller.signal.aborted) {
          let next = payload as TrainingView;
          if (!next.signedIn && guestRestore.current) {
            try {
              const guest = JSON.parse(guestRestore.current) as TrainingView;
              if (
                !guest.signedIn &&
                guest.step === 1 &&
                typeof guest.text === "string" &&
                [
                  "explain",
                  "demonstrate",
                  "imitate",
                  "practice",
                  "cold",
                ].includes(guest.phase)
              )
                next = guest;
            } catch {
              /* Unreadable guest state starts fresh. */
            }
          }
          setView(next);
        }
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Training could not load.");
      });
    return () => {
      live.current = false;
      controller.abort();
    };
  }, [guestReady, reload, sessionKey]);

  async function update(action: "advance" | "submit") {
    if (!view || sending.current) return;
    sending.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/rl-training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          version: view.version,
          ...(action === "submit" ? { answer: draft } : {}),
          ...(!view.signedIn
            ? { guest: { phase: view.phase, move: view.move, rep: view.rep } }
            : {}),
        }),
      });
      const payload = await response.json();
      if (!live.current) return;
      if (!response.ok) {
        setError(payload.error ?? "Unable to submit.");
        return;
      }
      const next = payload as TrainingView;
      if (
        next.step !== view.step ||
        next.move !== view.move ||
        next.phase !== view.phase ||
        next.rep !== view.rep ||
        next.variant !== view.variant
      ) {
        saveDraft("");
      }
      if (!next.signedIn) saveGuestView(JSON.stringify(next));
      setView(next);
    } catch {
      if (live.current)
        setError(
          "Training could not submit the rep. Your draft is still here.",
        );
    } finally {
      sending.current = false;
      if (live.current) setPending(false);
    }
  }

  return (
    <section
      className={styles.panel}
      aria-label="RL Environment and Eval Engineering Training"
    >
      {!view ? (
        <>
          <h1>RL Environment &amp; Eval Engineering</h1>
          <p role="status">{error || "Restoring your current stage…"}</p>
          {error && (
            <button onClick={() => setReload((n) => n + 1)}>
              Retry loading
            </button>
          )}
        </>
      ) : (
        <>
          <small>
            STEP {view.step} / {view.total} ·{" "}
            {["explain", "demonstrate", "imitate", "practice"].includes(
              view.phase,
            )
              ? `CRAWL · MOVE ${view.move} / ${view.moves}`
              : view.step === view.total
                ? "RUN"
                : "WALK"}
          </small>
          <h1>{view.title}</h1>
          <h2>
            {labels[view.phase]}
            {view.phase === "practice" || view.phase === "defense"
              ? ` · ${view.rep + 1} of 2`
              : ""}
          </h2>
          <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {view.text}
          </div>
          {view.demo && (
            <figure>
              <figcaption>Worked example</figcaption>
              <pre aria-label="Worked example code">
                <code>{view.demo.body}</code>
              </pre>
            </figure>
          )}
          {view.demo && view.demo.language === "python" && (
            <details>
              <summary>Run the reference</summary>
              <p>
                Save it as <code>rep.py</code>, then in a scratch directory run:
              </p>
              <pre>
                <code>
                  {"uv run --python 3.12 --with 'pydantic>=2,<3' python rep.py"}
                </code>
              </pre>
            </details>
          )}
          {!view.signedIn && (
            <p>
              Guest practice: try Step 1’s micro-reps. An account with
              structured review is required for qualification; this guest run
              does not award progress.
            </p>
          )}
          {view.phase === "complete" ? null : view.phase === "explain" ||
            view.phase === "demonstrate" ? (
            <button disabled={pending} onClick={() => void update("advance")}>
              {view.phase === "explain"
                ? "Show the worked example"
                : "Imitate this move"}
            </button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim()) void update("submit");
              }}
            >
              {(view.phase === "cold" || view.phase === "defense") && (
                <p>
                  Review checks the submitted evidence against the task. It does
                  not execute your code. Include local test output when the
                  prompt requires it.
                </p>
              )}
              <label htmlFor="rl-training-answer">
                {view.answerKind === "python-function"
                  ? "Your function"
                  : view.phase === "practice" || view.phase === "imitate"
                    ? "Your rep"
                    : "Your code or defense"}
              </label>
              <textarea
                id="rl-training-answer"
                value={draft}
                maxLength={8000}
                spellCheck={false}
                disabled={!ready || pending}
                rows={
                  view.phase === "cold"
                    ? 12
                    : view.answerKind === "python-function"
                      ? 8
                      : 3
                }
                onChange={(event) => saveDraft(event.target.value)}
              />
              <button
                disabled={
                  !ready ||
                  !draft.trim() ||
                  pending ||
                  (!view.canReview &&
                    (view.phase === "cold" || view.phase === "defense"))
                }
              >
                {pending ? "Checking…" : "Check this rep"}
              </button>
              {!view.canReview &&
                (view.phase === "cold" || view.phase === "defense") && (
                  <p>
                    Structured review is not enabled for this account. Your
                    draft stays here; the next stage remains locked.
                  </p>
                )}
            </form>
          )}
          {view.status && <p role="status">{view.status}</p>}
          {error && <p role="alert">{error}</p>}
          {error && (
            <button disabled={pending} onClick={() => setReload((n) => n + 1)}>
              Reload current stage
            </button>
          )}
        </>
      )}
    </section>
  );
}
