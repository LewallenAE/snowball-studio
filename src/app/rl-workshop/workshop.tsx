"use client";

import { useEffect, useRef, useState } from "react";
import { checkSpec, lessons, toolChecks } from "../../content/rl-workshop";
import styles from "./workshop.module.css";

const key = "snowball:rl-workshop:v1";
const stages = ["Teach", "Build & defend", "Adapt", "Mastery gate"] as const;
const fields = ["guided", "defense", "variation", "mastery"] as const;
type Field = (typeof fields)[number];
type Draft = Partial<Record<Field, string>> & {
  stage: number;
  complete?: true;
};
type Progress = { selected: number; drafts: Draft[] };
const blank: Progress = {
  selected: 0,
  drafts: lessons.map(() => ({ stage: 0 })),
};
type Feedback = { passed: boolean; detail: string[]; source: string };

function restore(raw: string | null): Progress {
  try {
    const p = JSON.parse(raw ?? "null");
    if (!Array.isArray(p?.drafts)) return blank;
    const drafts = lessons.map((_, i): Draft => {
      const entry = p.drafts[i];
      const stage = entry?.stage;
      const saved: Draft = {
        stage:
          Number.isInteger(stage) && stage >= 0 && stage < stages.length
            ? stage
            : 0,
      };
      for (const field of fields)
        if (typeof entry?.[field] === "string")
          saved[field] = entry[field].slice(0, 8000);
      if (
        saved.stage === 3 &&
        saved.mastery?.trim() &&
        entry?.complete === true
      )
        saved.complete = true;
      return saved;
    });
    return { selected: p.selected === 1 && drafts[0].complete ? 1 : 0, drafts };
  } catch {
    return blank;
  }
}

export function Workshop() {
  const [progress, setProgress] = useState(blank);
  const [view, setView] = useState(0);
  const [ready, setReady] = useState(false);
  const [storageOK, setStorageOK] = useState(true);
  const [docOpen, setDocOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [coaching, setCoaching] = useState(false);
  const [rubric, setRubric] = useState<number[]>([]);
  const [checking, setChecking] = useState(false);
  const runId = useRef(0);
  const docsButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const { selected, drafts } = progress;
  const lesson = lessons[selected];
  const draft = drafts[selected];
  const editorField: Field =
    view === 1 ? "guided" : view === 2 ? "variation" : "mastery";
  const editor = draft[editorField] ?? "";

  useEffect(() => {
    try {
      const saved = restore(localStorage.getItem(key));
      setProgress(saved);
      setView(saved.drafts[saved.selected].stage);
    } catch {
      setStorageOK(false);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(progress));
    } catch {
      setStorageOK(false);
    }
  }, [progress, ready]);
  useEffect(() => {
    if (!docOpen) return;
    closeButton.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setDocOpen(false);
        docsButton.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [docOpen]);

  function update(patch: Partial<Draft>) {
    setProgress((p) => ({
      ...p,
      drafts: p.drafts.map((d, i) => (i === selected ? { ...d, ...patch } : d)),
    }));
  }
  function move(step: number) {
    runId.current += 1;
    setChecking(false);
    setFeedback(null);
    setCoaching(false);
    setRubric([]);
    setView(step);
  }
  function advance() {
    const next = Math.min(view + 1, stages.length - 1);
    update({ stage: Math.max(draft.stage, next) });
    move(next);
  }
  function chooseLesson(index: number) {
    if (index > 0 && !drafts[index - 1].complete) return;
    setProgress((p) => ({ ...p, selected: index }));
    move(drafts[index].stage);
  }
  async function runChecks() {
    const token = ++runId.current;
    const submitted = editor;
    setChecking(true);
    setFeedback(null);
    try {
      let detail: string[];
      if (selected === 0) {
        detail = checkSpec(
          submitted,
          "T24",
          view === 1 ? "billing" : "disputes",
          1,
        );
      } else {
        const { runOfflinePythonChecks } =
          await import("../../lib/mini-python");
        const checks = toolChecks(view === 1 ? "route" : "review");
        const output = runOfflinePythonChecks(
          submitted,
          checks.map((item) => item.check),
        );
        detail = output.error
          ? [output.error]
          : checks.flatMap((item, i) =>
              output.cases[i]?.passed
                ? []
                : [
                    item.label +
                      (output.cases[i]?.error
                        ? ": " + output.cases[i].error
                        : "."),
                  ],
            );
      }
      if (token === runId.current)
        setFeedback({ passed: !detail.length, detail, source: submitted });
    } catch {
      if (token === runId.current)
        setFeedback({
          passed: false,
          detail: ["Could not run the local checks. Try again."],
          source: submitted,
        });
    } finally {
      if (token === runId.current) setChecking(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.heading}>
        <small>SNOWBALL STUDIO / ALTERNATE CURRICULUM</small>
        <h1>RL Task Workshop</h1>
        <p>
          Task first. Learn one move, practice it with the example in view, then
          use it on an open brief.
        </p>
        <a href="/#rl-e2e">Compare with the original end-to-end track →</a>
      </div>
      <nav className={styles.lessonNav} aria-label="Workshop lessons">
        {lessons.map((item, index) => (
          <button
            key={item.title}
            aria-current={selected === index ? "step" : undefined}
            disabled={!ready || (index > 0 && !drafts[index - 1].complete)}
            onClick={() => chooseLesson(index)}
          >
            {index + 1}. {item.title}
            {drafts[index].complete
              ? " ✓"
              : index > 0 && !drafts[index - 1].complete
                ? " · Locked"
                : ""}
          </button>
        ))}
      </nav>
      <div className={styles.topRow}>
        <nav className={styles.steps} aria-label="Lesson steps">
          {stages.map((stage, index) => (
            <button
              key={stage}
              aria-current={view === index ? "step" : undefined}
              disabled={!ready || index > draft.stage}
              onClick={() => move(index)}
            >
              {index + 1}. {stage}
            </button>
          ))}
        </nav>
        <button
          ref={docsButton}
          type="button"
          aria-expanded={docOpen}
          aria-controls="workshop-docs"
          onClick={() => setDocOpen(!docOpen)}
        >
          Docs reference
        </button>
      </div>
      <div className={styles.workspace} data-docs={docOpen}>
        <div className={styles.lesson}>
          <section className={styles.card} aria-labelledby="lesson-heading">
            <small>WORKED EXAMPLE · ALWAYS VISIBLE</small>
            <h2 id="lesson-heading">{lesson.title}</h2>
            <p>{lesson.why}</p>
            <div className={styles.path}>{lesson.path}</div>
            <pre>
              <code>{lesson.example}</code>
            </pre>
            {selected === 1 && (
              <details>
                <summary>
                  Run the example in your own Python environment
                </summary>
                <p>
                  Save the code above as <code>contracts.py</code>. From the
                  same directory on Linux, macOS, or WSL, run:
                </p>
                <pre>
                  <code>
                    {
                      'python3 -m venv .venv\n.venv/bin/python -m pip install "pydantic>=2,<3"\n.venv/bin/python contracts.py'
                    }
                  </code>
                </pre>
                <p>
                  No output means the assertion passed. The browser checks below
                  do not need this setup.
                </p>
              </details>
            )}
            <details open={view === 0 || undefined}>
              <summary>Why each part is here</summary>
              <dl>
                {lesson.lines.map(([part, note]) => (
                  <div key={part}>
                    <dt>
                      <code>{part}</code>
                    </dt>
                    <dd>{note}</dd>
                  </div>
                ))}
              </dl>
            </details>
            {view === 0 && (
              <button
                className={styles.primary}
                disabled={!ready}
                onClick={advance}
              >
                Start guided rep →
              </button>
            )}
          </section>
          {view !== 0 && (
            <section className={styles.card} aria-labelledby="rep-heading">
              <small>STEP {view + 1} OF 4</small>
              <h2 id="rep-heading">{stages[view]}</h2>
              <p>
                {view === 1
                  ? lesson.guided
                  : view === 2
                    ? lesson.variation
                    : lesson.mastery}
              </p>
              <label htmlFor="rep-editor">
                {view === 3
                  ? "Your deliverable and short rationale"
                  : selected === 0
                    ? "Your task spec (JSON)"
                    : "Your tool contract (Python)"}
              </label>
              <textarea
                id="rep-editor"
                spellCheck={false}
                maxLength={8000}
                value={editor}
                onChange={(event) => {
                  runId.current += 1;
                  setChecking(false);
                  setFeedback(null);
                  setRubric([]);
                  update({
                    [editorField]: event.target.value,
                    ...(view === 3 ? { complete: undefined } : {}),
                  });
                }}
              />
              {view !== 3 ? (
                <>
                  <p className={styles.muted}>
                    {selected === 0
                      ? "Checks the spec against the stated exercise. No database is run."
                      : "Local checks use Snowball’s Python simulator. For actual Pydantic behavior, run contracts.py with Pydantic 2 installed."}
                  </p>
                  <button
                    disabled={!editor.trim() || checking}
                    onClick={runChecks}
                  >
                    {checking ? "Checking…" : "Check this rep"}
                  </button>
                  {feedback?.source === editor && (
                    <div className={styles.feedback} role="status">
                      {feedback.passed ? (
                        "All checks passed."
                      ) : (
                        <ul>
                          {feedback.detail.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {view === 1 && (
                    <div className={styles.defense}>
                      <label htmlFor="rep-defense">Defend your choice</label>
                      <p>{lesson.defense}</p>
                      <textarea
                        id="rep-defense"
                        rows={3}
                        maxLength={8000}
                        value={draft.defense ?? ""}
                        onChange={(event) =>
                          update({ defense: event.target.value })
                        }
                      />
                      <button
                        disabled={!draft.defense?.trim()}
                        onClick={() => setCoaching(!coaching)}
                        aria-expanded={coaching}
                      >
                        {coaching
                          ? "Hide coach notes"
                          : "Compare with coach notes"}
                      </button>
                      {coaching && (
                        <p className={styles.feedback}>{lesson.coaching}</p>
                      )}
                    </div>
                  )}
                  <button
                    className={styles.primary}
                    disabled={
                      !feedback?.passed ||
                      feedback.source !== editor ||
                      (view === 1 && !draft.defense?.trim())
                    }
                    onClick={advance}
                  >
                    Continue →
                  </button>
                </>
              ) : (
                <>
                  <fieldset className={styles.defense}>
                    <legend>Self-review rubric</legend>
                    <p className={styles.muted}>
                      More than one answer can work. Check your own evidence;
                      this is not AI-graded.
                    </p>
                    {lesson.rubric.map((item, index) => (
                      <label className={styles.check} key={item}>
                        <input
                          type="checkbox"
                          disabled={!editor.trim()}
                          checked={rubric.includes(index)}
                          onChange={(e) =>
                            setRubric((old) =>
                              e.target.checked
                                ? [...old, index]
                                : old.filter((v) => v !== index),
                            )
                          }
                        />{" "}
                        {item}
                      </label>
                    ))}
                  </fieldset>
                  {draft.complete ? (
                    <div className={styles.feedback} role="status">
                      Self-review complete.{" "}
                      {selected === 0 && (
                        <button onClick={() => chooseLesson(1)}>
                          Open the tool contract lesson →
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      className={styles.primary}
                      disabled={
                        !editor.trim() || rubric.length !== lesson.rubric.length
                      }
                      onClick={() => update({ complete: true })}
                    >
                      Mark self-review complete
                    </button>
                  )}
                </>
              )}
            </section>
          )}
        </div>
        {docOpen && (
          <aside
            className={styles.drawer}
            id="workshop-docs"
            aria-labelledby="docs-title"
          >
            <div className={styles.topRow}>
              <small>IN-PAGE REFERENCE</small>
              <button
                ref={closeButton}
                aria-label="Close docs"
                onClick={() => {
                  setDocOpen(false);
                  docsButton.current?.focus();
                }}
              >
                Close
              </button>
            </div>
            <h2 id="docs-title">{lesson.docs.title}</h2>
            <p>{lesson.docs.text}</p>
            <pre>
              <code>{lesson.docs.example}</code>
            </pre>
            <a href={lesson.docs.href} target="_blank" rel="noreferrer">
              Open full docs ↗
            </a>
          </aside>
        )}
      </div>
      <p className={styles.muted}>
        {storageOK
          ? "Drafts are saved in this browser. Original-track progress is separate."
          : "Browser storage is unavailable; drafts will not survive a reload."}{" "}
        No paid model calls.
      </p>
    </main>
  );
}
