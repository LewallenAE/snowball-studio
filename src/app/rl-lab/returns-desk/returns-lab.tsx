"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { startPythonRun } from "../../../lib/python-runner";
import {
  code,
  exportDraft,
  program,
  steps,
  type Drafts,
  type Notebook,
} from "./pilot";
import s from "./returns.module.css";

const key = "snowball.returns.v1";
function download(name: string, book: Notebook) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(book, null, 1)], {
      type: "application/x-ipynb+json",
    }),
  );
  a.href = url;
  a.download = name + ".ipynb";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function output(book: Notebook, id: number) {
  return book.cells[id].outputs
    ?.map((o) => o.text.join(""))
    .join("")
    ?.trim();
}
function Contrast() {
  return (
    <figure className={s.diagram}>
      <figcaption>Order R17 · Two possible histories</figcaption>
      {[
        ["Customer confirms", "Agent submits"],
        ["Agent submits", "Customer confirms"],
      ].map(([a, b], i) => (
        <div key={a}>
          <strong>{i ? "B" : "A"}</strong>
          <div className={a.startsWith("Agent") ? s.submit : s.confirm}>
            {a}
          </div>
          →
          <div className={b.startsWith("Agent") ? s.submit : s.confirm}>
            {b}
          </div>
          →<em>Return open</em>
        </div>
      ))}
      <figcaption>Same final record · Both scored 1/1</figcaption>
    </figure>
  );
}

type Result = { ok: boolean; message: string };
export default function ReturnsLab({
  notebook,
  worked,
}: {
  notebook: Notebook;
  worked: Notebook;
}) {
  const [index, move] = useState(0);
  const [drafts, save] = useState<Drafts>({});
  const [storage, status] = useState<"loading" | "saved" | "memory">("loading");
  const [result, report] = useState<Result | null>(null);
  const [running, setRunning] = useState("");
  const stop = useRef<null | (() => void)>(null);
  const step = steps[index];
  const value = drafts[step.cell] ?? code(notebook, step.cell);
  const colab = !!step.recorded;
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "{}");
      const saved: Drafts = {};
      for (const { cell } of steps)
        if (typeof data?.[cell] === "string") saved[cell] = data[cell];
      save(saved);
      status("saved");
    } catch {
      status("memory");
    }
    return () => stop.current?.();
  }, []);
  function edit(text: string) {
    const next = { ...drafts, [step.cell]: text };
    save(next);
    report(null);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      status("saved");
    } catch {
      status("memory");
    }
  }
  function go(i: number) {
    if (running) return;
    move(i);
    report(null);
    window.scrollTo(0, 0);
  }
  function run() {
    if (colab || running) return;
    const missing = steps
      .slice(0, index + 1)
      .findIndex(({ cell }) =>
        (drafts[cell] ?? code(notebook, cell)).includes("...  # ✎"),
      );
    if (missing >= 0) {
      report({
        ok: false,
        message:
          missing === index
            ? "Replace the ... on the marked line with your Python first."
            : "This run uses your earlier work. Finish step " +
              (missing + 1) +
              " · " +
              steps[missing].name +
              " first.",
      });
      return;
    }
    setRunning("Loading Python…");
    report(null);
    stop.current = startPythonRun(
      {
        source: program(notebook, drafts, index),
        lab: true,
        anyPair: false,
        checks: ["pass"],
      },
      () => setRunning("Running…"),
      (data) => {
        stop.current = null;
        setRunning("");
        const error = data.error || data.cases[0]?.error;
        report({
          ok: !!data.cases[0]?.passed && !error,
          message: [data.output, error].filter(Boolean).join("\n"),
        });
      },
    );
  }
  const myBook = () => download("Returns-desk", exportDraft(notebook, drafts));
  return (
    <div className={s.shell}>
      <div className={s.nav}>
        <div>
          <Link href="/">← Studio</Link> &nbsp; / &nbsp; RL Research Lab &nbsp;
          / &nbsp; <strong>Returns desk</strong>
        </div>
        <div className={s.actions}>
          <button onClick={() => download("Returns-desk-worked", worked)}>
            Worked notebook ↓
          </button>
          <button onClick={myBook} disabled={storage === "loading"}>
            My notebook ↓
          </button>
        </div>
      </div>
      <p>First-action demo · The model chooses one tool and a script handles the follow-up. <Link href="/rl-lab/define-task">Start with task definition →</Link></p>
      <div className={s.picker}>
        <label htmlFor="pilot-step">
          Step {String(index + 1).padStart(2, "0")} / 10
        </label>
        <select
          id="pilot-step"
          disabled={!!running}
          value={index}
          onChange={(e) => go(Number(e.target.value))}
        >
          {steps.map((a, i) => (
            <option value={i} key={a.cell}>
              {i + 1}. {a.name}
            </option>
          ))}
        </select>
        <button
          disabled={!!running || index === 0}
          onClick={() => go(index - 1)}
        >
          ← Back
        </button>
        {index < steps.length - 1 ? (
          <button
            className={s.next}
            disabled={!!running}
            onClick={() => go(index + 1)}
          >
            Next →
          </button>
        ) : (
          <button className={s.next} onClick={myBook}>
            Save notebook ↓
          </button>
        )}
      </div>
      <div className={s.grid} key={index}>
        <div className={s.lesson}>
          <small>
            Returns desk &nbsp; / &nbsp;{" "}
            {index === 0 ? "Case brief" : step.name}
          </small>
          <h1>{step.title}</h1>
          <p>{step.intro}</p>
          {index === 0 && <Contrast />}
          {step.exampleResult !== undefined && index > 0 && (
            <pre>{output(worked, step.exampleResult)}</pre>
          )}
          <p>{step.explain}</p>
          {index === 0 && (
            <>
              <h2>Find the cutoff</h2>
              <p>
                <code>.index("submit")</code> finds the position of the write.
                Counting starts at zero. A slice like <code>events[:2]</code>{" "}
                keeps the first two events and excludes the third.
              </p>
              <pre>{code(notebook, 3)}</pre>
              <pre className={s.print}>{output(worked, 3)}</pre>
              <p>
                Use <code>in</code> to ask whether an event appears in a
                collection. For example, <code>"request" in early[:1]</code> is
                true. Which part of each trace should count as evidence?
              </p>
            </>
          )}
          {index > 0 && step.example !== undefined && (
            <details open={!step.exampleResult}>
              <summary>
                {step.example === 44
                  ? "Your original decoder"
                  : "Walk through the Python"}
              </summary>
              <pre>{drafts[step.example] ?? code(notebook, step.example)}</pre>
            </details>
          )}
          {step.recorded && (
            <div className={s.recorded}>
              <h2>Recorded run · CPU</h2>
              <p>
                These results come from the worked notebook using
                SmolLM2-360M-Instruct. Your draft runs in Colab.
              </p>
              {step.recorded.map((n) => (
                <pre key={n}>{output(worked, n)}</pre>
              ))}
            </div>
          )}
          <div className={s.source}>
            Research basis &nbsp;{" "}
            <a href={step.source[1]} target="_blank" rel="noreferrer">
              {step.source[0]} ↗
            </a>
          </div>
        </div>
        <div className={s.panel}>
          <small>
            {colab ? "Colab" : "Browser Python"} &nbsp; / &nbsp;{" "}
            {index === 9 ? "Decision memo" : "Guided practice"}
          </small>
          <h2>{step.name}</h2>
          <p>{step.prompt}</p>
          <div className={s.editor}>
            <div className={s.file}>
              <strong>Returns-desk.ipynb</strong>
              <span>
                {storage === "memory"
                  ? "In memory only"
                  : storage === "saved"
                    ? "Saved in browser"
                    : "Opening…"}
              </span>
            </div>
            <textarea
              aria-label="Python editor"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              value={value}
              rows={Math.max(6, value.split("\n").length + 2)}
              disabled={!!running || storage === "loading"}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (!colab && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                }
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  edit(
                    value.slice(0, start) +
                      "    " +
                      value.slice(el.selectionEnd),
                  );
                  requestAnimationFrame(() =>
                    el.setSelectionRange(start + 4, start + 4),
                  );
                }
              }}
            />
            <div className={s.controls}>
              {colab ? (
                <button onClick={myBook}>Download for Colab ↓</button>
              ) : running ? (
                <button
                  onClick={() => {
                    stop.current?.();
                    stop.current = null;
                    setRunning("");
                  }}
                >
                  Stop
                </button>
              ) : (
                <button onClick={run} disabled={storage === "loading"}>
                  ▶ &nbsp; Run Python
                </button>
              )}
              <span>
                {colab ? "Includes your edits" : running || "Ctrl / ⌘ + Enter"}
              </span>
            </div>
          </div>
          <div aria-live="polite">
            {result && (
              <div className={result.ok ? s.success : s.error}>
                <strong>
                  {result.ok ? "Run complete" : "Check your draft"}
                </strong>
                <pre>{result.message}</pre>
              </div>
            )}
          </div>
          {colab && (
            <p>
              Open{" "}
              <a
                href="https://colab.research.google.com/"
                target="_blank"
                rel="noreferrer"
              >
                Google Colab ↗
              </a>{" "}
              and upload your notebook. Run the cells in order. Your unfinished
              lines stay blank.
            </p>
          )}
          <details>
            <summary>Hint</summary>
            <p>{step.hint}</p>
          </details>
          <details>
            <summary>View solution</summary>
            <pre>{code(worked, step.cell)}</pre>
          </details>
          {!colab && index > 0 && (
            <div className={s.note}>
              Runs your earlier drafts in order. No answers are filled in.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
