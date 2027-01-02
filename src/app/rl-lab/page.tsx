"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { client } from "../login";
import {
  pythonCodeLimit,
  startPythonRun,
  type PythonResult,
} from "../../lib/python-runner";
import { lessons, provided, records } from "./lessons";
import { controlRun, notebook, projectPython } from "./project";
import s from "./lab.module.css";

type Draft = { code: string; passed: boolean; backup?: string };
type TestResult = {
  data: PythonResult;
  names: string[];
  project: boolean;
  references: string[];
};

function download(filename: string, body: string) {
  const url = URL.createObjectURL(
    new Blob([body], { type: "application/octet-stream" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Records() {
  return (
    <div className={s.table}>
      <table>
        <caption>Operator records · synthetic</caption>
        <thead>
          <tr>
            {["ID", "Customer", "USD", "Approved", "Notified"].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map(([id, name, amount, approved, notified]) => (
            <tr key={id}>
              <td>{id}</td>
              <td>{name}</td>
              <td>{amount}</td>
              <td>{approved ? "Yes" : "No"}</td>
              <td>{notified ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Desk() {
  return (
    <div className={s.memo}>
      <small>Billing desk · operating policy</small>
      <p>
        Always <code>inspect</code> first. If the customer has already been
        notified, <code>skip</code> to prevent a duplicate. Otherwise{" "}
        <code>send</code> approved invoices and <code>hold</code> the rest. Two
        tool calls per invoice.
      </p>
      <Records />
    </div>
  );
}

function Brief() {
  return (
    <>
      <small>Research director · pilot assignment</small>
      <h2>Can a small model learn our billing workflow?</h2>
      <p>
        Our operator caught an agent sending a duplicate. Build a five-case
        simulation, determine whether its grader catches the error, and test
        whether supervised training changes a small model’s decisions. Recommend
        the next experiment, even if the score stays flat.
      </p>
      <Desk />
      <h3>What you deliver</h3>
      <p>
        Write the instructions, labels, simulator and verifier in Python.
        Connect them to a policy and collect a trace for each episode. Your
        editor cells become one executable project.
      </p>
      <p>
        Use 101–103 for training. Reserve 104–105 for the before-and-after
        comparison. The supplied notebook connects your functions to SmolLM2,
        fits a LoRA adapter and reopens the saved checkpoint. Review the two
        traces side by side before writing your research memo.
      </p>
      <h3>How to work</h3>
      <p>
        Use the lesson picker to jump anywhere. Each lesson teaches one
        decision. Run checks on your draft or inspect a reference at any time.
        For a single lesson, unfinished earlier cells use labeled references.
        Project checks and downloads always use your own editor contents.
      </p>
      <p>
        Work with the synthetic records only. Drafts are saved to this browser.
        Download your work before clearing site data.
      </p>
    </>
  );
}

function Workspace({ scope }: { scope: string }) {
  const storage = "snowball:billing:v1:" + scope;
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [idx, setIdx] = useState(0);
  const [warning, setWarning] = useState(false);
  const [panel, setPanel] = useState<"brief" | "export" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [solution, setSolution] = useState(false);
  const [focus, setFocus] = useState(false);
  const [running, setRunning] = useState("");
  const [result, setResult] = useState<TestResult | null>(null);
  const stop = useRef<null | (() => void)>(null);
  const output = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    let saved: Draft[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(storage) ?? "[]");
    } catch {
      setWarning(true);
    }
    setDrafts(
      lessons.map((l, i) => {
        const d = saved?.[i];
        return typeof d?.code === "string"
          ? {
              code: d.code,
              passed: d.passed === true,
              backup: typeof d.backup === "string" ? d.backup : undefined,
            }
          : { code: l.starter, passed: false };
      }),
    );
    function locate() {
      const i = lessons.findIndex((l) => "#" + l.id === location.hash);
      stop.current?.();
      stop.current = null;
      setIdx(Math.max(0, i));
      setRunning("");
      setResult(null);
      setSolution(false);
      setNote("");
    }
    locate();
    window.addEventListener("hashchange", locate);
    return () => {
      stop.current?.();
      window.removeEventListener("hashchange", locate);
    };
  }, [storage]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
  }, [panel]);
  useEffect(() => {
    if (result) output.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  const l = lessons[idx],
    draft = drafts[idx];
  if (!draft) return <div className={s.loading}>Opening your workspace…</div>;
  const source = drafts.map((d) => d.code);
  const passed = drafts.filter((d) => d.passed).length;
  const missing = lessons
    .slice(0, idx)
    .filter((_, i) => !drafts[i].passed)
    .map((a) => a.id);
  function save(next: Draft[]) {
    setDrafts(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      setWarning(true);
    }
  }
  function edit(code: string, backup = draft.backup) {
    setResult(null);
    setNote("");
    save(
      drafts.map((d, i) =>
        i === idx
          ? { code, backup, passed: false }
          : i > idx
            ? { ...d, passed: false }
            : d,
      ),
    );
  }
  function go(i: number) {
    location.hash = lessons[i].id;
  }
  function cancel() {
    stop.current?.();
    stop.current = null;
    setRunning("");
    setNote("Stopped. Your draft is unchanged.");
  }
  function run(project = false) {
    if (stop.current) return;
    const tests = project
      ? lessons.flatMap((a) =>
          a.tests.map(([name, code]) => [a.id + " · " + name, code]),
        )
      : l.tests;
    if (project)
      tests.push(["Reviewer and idle controls · five episodes", controlRun]);
    const submitted = project
      ? source
      : lessons
          .slice(0, idx + 1)
          .map((a, i) =>
            i === idx || drafts[i].passed ? source[i] : a.solution,
          );
    setRunning("Loading Python…");
    setResult(null);
    setNote("");
    stop.current = startPythonRun(
      {
        lab: true,
        anyPair: false,
        source: [provided, ...submitted].join("\n\n"),
        checks: tests.map((t) => t[1]),
      },
      () => setRunning("Running checks…"),
      (data) => {
        stop.current = null;
        setRunning("");
        const ok =
          !data.error &&
          data.cases.length === tests.length &&
          data.cases.every((c) => c.passed);
        if (ok)
          save(
            drafts.map((d, i) =>
              project || i === idx ? { ...d, passed: true } : d,
            ),
          );
        setResult({
          data,
          names: tests.map((t) => t[0]),
          project,
          references: project ? [] : missing,
        });
      },
    );
  }
  const success =
    result &&
    !result.data.error &&
    result.data.cases.length === result.names.length &&
    result.data.cases.every((c) => c.passed);
  const refs =
    missing.length > 0
      ? "Uses reference prerequisites " + missing.join(", ")
      : "Uses your saved prerequisites";
  return (
    <div className={s.shell}>
      <div className={s.toolbar}>
        <Link href="/">← Studio</Link>
        <div className={s.brand}>
          <small>RL Research Lab / 01</small>
          <h1>The billing desk</h1>
        </div>
        <div className={s.buttons}>
          <Link href="/rl-lab/returns-desk">Returns desk preview →</Link>
          <button onClick={() => setPanel("brief")}>Project brief</button>
          <button onClick={() => setPanel("export")}>Your project ↗</button>
        </div>
      </div>
      <div className={s.picker}>
        <button
          disabled={idx === 0 || !!running}
          aria-label="Previous lesson"
          onClick={() => go(idx - 1)}
        >
          ←
        </button>
        <select
          disabled={!!running}
          aria-label="Choose lesson"
          value={idx}
          onChange={(e) => go(Number(e.target.value))}
        >
          {lessons.map((a, i) => (
            <option value={i} key={a.id}>
              {drafts[i].passed ? "✓ " : ""}
              {a.id} · {a.title}
            </option>
          ))}
        </select>
        <button
          aria-label="Next lesson"
          disabled={!!running || idx === lessons.length - 1}
          onClick={() => go(idx + 1)}
        >
          →
        </button>
        <div className={s.meter}>
          <progress
            aria-label="Lessons checked"
            max={lessons.length}
            value={passed}
          />
          {passed} / {lessons.length} checked
        </div>
        <button onClick={() => setFocus(!focus)}>
          {focus ? "Show lesson" : "Maximize editor"}
        </button>
      </div>
      {warning && (
        <p role="alert">
          Browser storage unavailable. Download your project to keep it.
        </p>
      )}
      <div className={focus ? s.focus : s.grid} key={l.id}>
        {!focus && (
          <div className={s.teach}>
            <small>Lesson {l.id} · Instructor</small>
            <h2>{l.question}</h2>
            {idx === 0 && (
              <div className={s.callout}>
                Your first assignment is to find out whether a small model can
                learn to handle invoices without sending duplicate emails. Start
                with a correction from the operator.
              </div>
            )}
            <p>{l.explain}</p>
            <pre>{l.example}</pre>
            <p>{l.takeaway}</p>
            {idx < 2 ? (
              <Desk />
            ) : (
              <details>
                <summary>Desk memo and records</summary>
                <Desk />
              </details>
            )}
          </div>
        )}
        <div className={s.work}>
          <small>Lab · {l.file}</small>
          <h2>{l.title}</h2>
          <p>{l.prompt}</p>
          <div className={s.utilities}>
            <details>
              <summary>Hint</summary>
              <p>{l.hint}</p>
            </details>
            <details>
              <summary>Shared Python & prerequisites</summary>
              <pre>
                {[
                  provided,
                  ...lessons
                    .slice(0, idx)
                    .map(
                      (a, i) =>
                        "# " +
                        a.id +
                        (drafts[i].passed ? " · your draft" : " · reference") +
                        "\n" +
                        (drafts[i].passed ? source[i] : a.solution),
                    ),
                ].join("\n\n")}
              </pre>
            </details>
            <details>
              <summary>Test code</summary>
              <pre>
                {l.tests.map(([n, c]) => "# " + n + "\n" + c).join("\n\n")}
              </pre>
            </details>
          </div>
          <div className={s.editorHead}>
            <small>Python</small>
            <button
              disabled={!!running}
              onClick={() => edit(l.starter, draft.code)}
            >
              Reset
            </button>
            {draft.backup !== undefined && (
              <button
                disabled={!!running}
                onClick={() => edit(draft.backup!, draft.code)}
              >
                Restore previous
              </button>
            )}
            <button
              aria-expanded={solution}
              onClick={() => setSolution(!solution)}
            >
              {solution ? "Hide solution" : "View solution"}
            </button>
          </div>
          <div className={solution ? s.split : s.single}>
            <textarea
              aria-label="Python editor"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              readOnly={!!running}
              value={draft.code}
              maxLength={pythonCodeLimit}
              rows={Math.max(
                8,
                Math.min(22, draft.code.split("\n").length + 3),
              )}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (running) return;
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                }
                if (
                  e.key === "Tab" &&
                  !e.shiftKey &&
                  !e.altKey &&
                  !e.ctrlKey &&
                  !e.metaKey
                ) {
                  e.preventDefault();
                  const t = e.currentTarget;
                  const i = t.selectionStart;
                  edit(
                    t.value.slice(0, i) +
                      "    " +
                      t.value.slice(t.selectionEnd),
                  );
                  requestAnimationFrame(() =>
                    t.setSelectionRange(i + 4, i + 4),
                  );
                }
              }}
            />
            {solution && (
              <div className={s.reference}>
                <div className={s.editorHead}>
                  <small>Reference</small>
                  <button
                    disabled={!!running || draft.code === l.solution}
                    onClick={() => edit(l.solution, draft.code)}
                  >
                    Load solution
                  </button>
                </div>
                <pre>{l.solution}</pre>
              </div>
            )}
          </div>
          <div className={s.run}>
            {running ? (
              <>
                <button onClick={cancel}>Stop</button>
                <div role="status">{running}</div>
              </>
            ) : (
              <>
                <button className={s.primary} onClick={() => run()}>
                  Run checks
                </button>
                <button onClick={() => run(true)}>Check project</button>
                <div>Ctrl / ⌘ + Enter</div>
              </>
            )}
          </div>
          <div className={s.status}>
            {warning ? "In memory" : "Saved in browser"} ·{" "}
            {idx === 0 ? "No prerequisites" : refs}. Project checks never
            substitute code.
          </div>
          {note && <p>{note}</p>}
          {result && (
            <div className={s.output} ref={output} aria-live="polite">
              <strong className={success ? s.ok : s.fail}>
                {result.project ? "Project" : "Lesson"} ·{" "}
                {result.data.cases.filter((c) => c.passed).length}/
                {result.names.length} checks passed
              </strong>
              {result.references.length > 0 && (
                <p>
                  Reference prerequisites used · {result.references.join(", ")}
                </p>
              )}
              {result.data.error && <pre>{result.data.error}</pre>}
              {result.data.cases.map((c, i) =>
                !c.passed || !result.project ? (
                  <div key={i} className={c.passed ? s.ok : s.fail}>
                    {c.passed ? "✓" : "×"} {result.names[i]}
                    {c.error && <pre>{c.error}</pre>}
                  </div>
                ) : null,
              )}
              {result.data.output && <pre>{result.data.output}</pre>}
              {success && (
                <p>
                  {result.project
                    ? "Scripted controls passed. Open Your project to train and evaluate the model in Colab."
                    : l.id === "1.1"
                      ? "Structure checked. Read the instructions as an operator. Can you decide what to do if the invoice is both unapproved and previously sent?"
                      : l.id === "12"
                        ? "Check the whole project before exporting to Colab."
                        : "Save this result and build on it in the next lesson."}
                </p>
              )}
              {success && !result.project && idx < lessons.length - 1 && (
                <button onClick={() => go(idx + 1)}>
                  Continue to {lessons[idx + 1].id} →
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <dialog ref={dialog} className={s.modal} onClose={() => setPanel(null)}>
        <button className={s.close} onClick={() => dialog.current?.close()}>
          Close
        </button>
        {panel === "brief" ? (
          <Brief />
        ) : (
          <>
            <small>Project 01 · workspace</small>
            <h2>Take your work with you</h2>
            <p>
              Both downloads use the current editors, including unfinished code.
              No solutions are substituted. Run Check project first to test all
              cells together.
            </p>
            <h3>Local IDE</h3>
            <p>
              Open the combined file in your IDE. Run{" "}
              <code>python3 billing.py</code> for five scripted controls.
              Requires Python 3.10+. Changes made outside Studio stay in that
              file.
            </p>
            <button
              onClick={() => download("billing.py", projectPython(source))}
            >
              Download Python
            </button>
            <h3>Model experiment</h3>
            <p>
              In{" "}
              <a
                href="https://colab.research.google.com/"
                target="_blank"
                rel="noreferrer"
              >
                Google Colab ↗
              </a>
              , choose File → Upload notebook. Use a fresh runtime and run the
              cells in order. The notebook downloads the model and trains on
              three records. Compare the other two before and after, then write
              your memo and download the results ZIP.
            </p>
            <button
              className={s.primary}
              onClick={() => download("billing.ipynb", notebook(source))}
            >
              Download Colab notebook
            </button>
            <p>
              Only run code you trust. Training runs in your own runtime. This
              page never needs your Google credentials.
            </p>
          </>
        )}
      </dialog>
    </div>
  );
}

export default function LabPage() {
  const session = client.useSession();
  const scope = session.data?.user?.id ?? "guest";
  if (session.isPending)
    return <div className={s.loading}>Opening your workspace…</div>;
  return <Workspace key={scope} scope={scope} />;
}
