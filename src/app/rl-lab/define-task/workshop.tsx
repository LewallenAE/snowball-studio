"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { startPythonRun } from "../../../lib/python-runner";
import {
  type Draft,
  labels,
  start,
  reference,
  runCode,
  setup,
  issue,
  docs,
  repo,
  revision,
  brief,
  builder,
} from "./task";
import s from "../returns-desk/returns.module.css";
import w from "./workshop.module.css";

const key = "snowball.scaler.v1";
const fields: (keyof Draft)[] = [
  "instruction",
  "observe",
  "truth",
  "compare",
  "scope",
];
const tasks = [
  [
    "Write the task in one paragraph",
    "Write the opening of the file the coding agent will read. Identify the component, triggering condition, expected behavior and deliverable. Leave the choice of implementation open.",
    "Could a developer tell which feature must stay stable and which must change? A request for a patch and regression tests also tells them what to hand back.",
  ],
  [
    "Replay the second batch",
    "Complete the loop body. Update the same fitted object with each batch, then inspect the two printed rows.",
    "Use model as the object and batch as the argument to partial_fit. Keep the call inside the loop.",
  ],
  [
    "Compute a target independently",
    "Return a vector of population variances, one for each feature. Use the original observations rather than reading any attributes from the estimator.",
    "Call np.nanvar on rows. Collapse the row axis and use the population denominator.",
  ],
  [
    "Try to fool your measurement",
    "Replace the missing expression. Compare every feature with floating-point tolerance. Reject missing results when a finite value is expected.",
    "np.allclose takes the observed array first, then the reference. A missing value must never count as a match here.",
  ],
  [
    "Finish the public requirements",
    "Append scope and acceptance criteria to your opening paragraph. Make each private probe defensible from the public wording. Keep test data and your research judgment private.",
    "Specify the input type, starting conditions, statistic, time of comparison and how gaps and later readings should behave.",
  ],
];
function lesson(i: number) {
  switch (i) {
    case 0:
      return (
        <>
          <h1>What job are you giving the agent?</h1>
          <p>
            Your team wants to know whether a coding agent can repair a
            streaming calculation without breaking working cases. The agent gets
            a clean scikit-learn checkout and your instructions. What single
            patch would give you evidence?
          </p>
          <div className={w.ticket}>
            <a href={issue} target="_blank" rel="noreferrer">
              scikit-learn / issue #35070 ↗
            </a>
            <h2>A gap in one column breaks later scaling</h2>
            <p>
              We train on batches. One input column sometimes has no readings
              for an entire batch. The scaler remembers its mean, but the
              variance disappears. Later, even a valid reading can produce a
              missing result.
            </p>
            <div>Public report · paraphrased</div>
          </div>
          <h2>How I turn a symptom into a task</h2>
          <p>
            I start with the smallest change a reviewer could observe. “Fix
            missing data” could mean deleting rows, filling gaps or changing how
            data is scaled. Each would produce a different patch.
          </p>
          <p>
            Imagine two sensors. A goes offline for an hour. B keeps reporting.
            If I throw away that hour, A’s history looks fine and B silently
            loses data. That gives me two responsibilities to put in the task.
          </p>
          <p>
            Now I can name the operation (
            <code>StandardScaler.partial_fit</code>), the condition that
            triggers the error and what a user should observe afterward. I leave
            the internal algorithm to the agent.
          </p>
          <h2>Where does the task end?</h2>
          <p>
            “Investigate the bug” lets the agent stop after explaining it.
            “Repair the behavior and add a regression test” gives the reviewer a
            patch to execute. Pick the latter when you intend to measure repair.
            The agent sees your brief. Your expected numbers and your probes
            stay with the reviewer.
          </p>
          <div className={s.source}>
            Method ·{" "}
            <a
              href="https://arxiv.org/pdf/2310.06770#page=2"
              target="_blank"
              rel="noreferrer"
            >
              SWE-bench, §2.1 ↗
            </a>{" "}
            pairs repository issues with executable evidence. Here we start
            before a repair has been established.
          </div>
        </>
      );
    case 1:
      return (
        <>
          <h1>Can we reproduce it?</h1>
          <p>
            A report is a claim. Before asking an agent to repair anything,
            establish that the failure exists on a specific version. Otherwise a
            working repository could earn a free pass.
          </p>
          <h2>Keep one thing constant</h2>
          <p>
            Each row is a time point. Each column is a sensor. The first batch
            gives both sensors a history. In the second, only B reports. A
            missing reading is recorded as <code>np.nan</code>.
          </p>
          <pre>{setup}</pre>
          <p>
            <code>fit</code> starts over. <code>partial_fit</code> updates an
            existing estimate. If I write <code>scaler.partial_fit(first)</code>{" "}
            and then <code>scaler.partial_fit(second)</code>, the same object
            sees both. A loop expresses those two calls once.
          </p>
          <p>
            Predict the mean of A. Its two values are 2 and 6, so the mean
            should stay at 4. Look at its variance next. What changed even
            though no reading arrived?
          </p>
          <details>
            <summary>Compare with the recorded 1.8.0 baseline</summary>
            <pre>{`             A       B
variance 1   4       4
variance 2   NaN    20
mean 2       4      16
probe        NaN     0`}</pre>
            <p>
              The browser uses the version bundled with Pyodide (1.6.1). We also
              reproduced this independently on the reported{" "}
              <a href={repo + "/tree/" + revision}>1.8.0 release ↗</a>. The
              export includes pinned reproduction commands.
            </p>
          </details>
        </>
      );
    case 2:
      return (
        <>
          <h1>How would you know the patch worked?</h1>
          <p>
            The submitted patch can change the estimator. If our answer key
            calls the same estimator, both could agree on a wrong answer. We
            need an independent calculation.
          </p>
          <h2>Do the arithmetic first</h2>
          <p>
            Population variance is the average squared distance from the mean.
            Missing observations contribute neither a distance nor a count. That
            follows the <a href={docs}>documented convention ↗</a>.
          </p>
          <pre>{`A    2, 6               mean = 4
     ((2−4)² + (6−4)²) / 2 = 4

B    10, 14, 18, 22     mean = 16
     (36 + 4 + 4 + 36) / 4 = 20`}</pre>
          <p>
            For Python, <code>np.nanvar</code> ignores missing inputs.{" "}
            <code>ddof=0</code> divides by the number observed. Choosing{" "}
            <code>axis=0</code> collapses rows and leaves one result per column.
          </p>
          <pre>{`readings = [[1, 10], [3, np.nan]]
np.nanmean(readings, axis=0)
# array([2., 10.])`}</pre>
          <p>
            The example calculates means. Use the same array layout to compute
            the statistic your verifier needs. Keeping all rows is affordable
            for our private checks even when a production streaming estimator
            cannot.
          </p>
        </>
      );
    case 3:
      return (
        <>
          <h1>Would a bad patch pass?</h1>
          <p>
            Try grading a patch that skips any batch containing a gap. It
            returns <code>[4, 4]</code>. A check on the first feature alone
            gives it full credit. That is a false positive.
          </p>
          <p>
            Now suppose an alternative repair returns{" "}
            <code>[4, 20.00000001]</code>. Strict equality could reject it for
            harmless rounding. That is a false negative.
          </p>
          <h2>Use both failures to design the check</h2>
          <pre>{`np.allclose([1., 2.00000001], [1., 2.])
# True
np.allclose([1., 3.], [1., 2.])
# False`}</pre>
          <p>
            <code>np.allclose</code> compares each value with a tolerance and
            returns one Boolean. We use its default tolerances on these
            equal-shaped examples. Setting <code>equal_nan=False</code> keeps
            missing values from counting as equal.
          </p>
          <p>
            The five trial outputs are deliberately constructed controls. Four
            lines of Python can expose a grading error before a single model
            rollout. They cannot estimate how frequently real agents will make
            that error.
          </p>
          <div className={s.source}>
            <a href="https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/">
              OpenAI · SWE-bench audit ↗
            </a>
          </div>
        </>
      );
    default:
      return (
        <>
          <h1>What can you fairly require?</h1>
          <p>
            Read your first paragraph as the engineer receiving this ticket.
            Would a reasonable engineer know that a column can resume later?
            Would they know that a healthy batch must keep working? If you test
            something the ticket never asked for, a valid patch could fail.
          </p>
          <h2>Draw the boundary</h2>
          <p>
            We can justify a narrow claim about population variance after
            incremental updates on dense, unweighted inputs. We have no evidence
            about sparse inputs, sample weights, speed or general ML ability.
            Keep those out of the promise.
          </p>
          <p>
            Run the unmodified library on five streams. The first two swap which
            sensor drops out. The third adds a recovery batch. The last two are
            controls with complete and partially missing observations. The probe
            checks every prefix and reports each mismatch.
          </p>
          <p>
            Expect failures on the original code. Your job is to explain what
            those failures establish. These are five variations of one task. The
            model hasn’t attempted it yet.
          </p>
          <div className={s.source}>
            Pinned source ·{" "}
            <a href={repo + "/tree/" + revision}>scikit-learn 1.8.0 ↗</a> ·
            Browser runtime 1.6.1
          </div>
        </>
      );
  }
}
function download(filename: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export default function Workshop() {
  const [i, move] = useState(0);
  const [draft, set] = useState<Draft>(start);
  const [status, persist] = useState("Opening…");
  const [busy, loading] = useState("");
  const [result, show] = useState("");
  const stop = useRef<null | (() => void)>(null);
  const field = fields[i];
  const text = draft[field];
  const last = i === 4;
  const writing = last || i === 0;
  const [title, prompt, hint] = tasks[i];
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "{}");
      const copy = { ...start };
      for (const name of [...fields, "rationale" as const])
        if (typeof data?.[name] === "string") copy[name] = data[name];
      set(copy);
      persist("Saved in browser");
    } catch {
      persist("In memory only");
    }
    return () => stop.current?.();
  }, []);
  function edit(name: keyof Draft, value: string) {
    const next = { ...draft, [name]: value };
    set(next);
    if (!writing) show("");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      persist("Saved in browser");
    } catch {
      persist("In memory only");
    }
  }
  function go(n: number) {
    if (!busy) {
      move(n);
      show("");
      window.scrollTo(0, 0);
    }
  }
  function run() {
    if (busy) return;
    const required = i === 1 ? [1] : i === 2 ? [2] : [2, 3];
    const missing = required.find(
      (n) => !draft[fields[n]].trim() || draft[fields[n]].includes("...  #"),
    );
    if (missing) {
      show(
        "Complete 1." +
          (missing + 1) +
          " · " +
          labels[missing] +
          " first. Your draft supplies the Python for this run.",
      );
      return;
    }
    loading("Loading Python and scikit-learn…");
    show("");
    stop.current = startPythonRun(
      {
        lab: true,
        scalerLab: true,
        anyPair: false,
        source: runCode(draft, i),
        checks: ["pass"],
      },
      () => loading("Running…"),
      (r) => {
        stop.current = null;
        loading("");
        const error = r.error || r.cases[0]?.error;
        show(
          [
            r.output,
            error ||
              (last
                ? "Baseline recorded. A failure identifies a stream the agent needs to repair."
                : "Run complete."),
          ]
            .filter(Boolean)
            .join("\n"),
        );
      },
    );
  }
  return (
    <div className={s.shell}>
      <div className={s.nav}>
        <div>
          <Link href="/">← Studio</Link> &nbsp; / &nbsp; RL Research Lab &nbsp;
          / &nbsp; <strong>Module 1 · Define a task</strong>
        </div>
        <div className={s.actions}>
          <button
            disabled={!brief(draft).trim()}
            onClick={() => download("instruction.md", brief(draft))}
          >
            Agent brief ↓
          </button>
          <button
            onClick={() => download("build_task.py", builder(draft))}
            disabled={status === "Opening…"}
          >
            Export task draft ↓
          </button>
        </div>
      </div>
      <div className={s.picker}>
        <label htmlFor="task-step">Lesson 1.{i + 1}</label>
        <select
          id="task-step"
          disabled={!!busy}
          value={i}
          onChange={(e) => go(Number(e.target.value))}
        >
          {labels.map((name, j) => (
            <option key={name} value={j}>
              1.{j + 1} · {name}
            </option>
          ))}
        </select>
        <button disabled={!!busy || !i} onClick={() => go(i - 1)}>
          ← Back
        </button>
        {!last && (
          <button
            className={s.next}
            disabled={!!busy}
            onClick={() => go(i + 1)}
          >
            Next →
          </button>
        )}
      </div>
      <div className={s.grid} key={i}>
        <div className={s.lesson}>
          <small>scikit-learn &nbsp; / &nbsp; {labels[i]}</small>
          {lesson(i)}
          <details>
            <summary>What will I hand off?</summary>
            <p>
              Your <code>instruction.md</code> goes to the coding agent. The
              private review folder holds your reproduction, variance probe,
              source record and research decision. Export task draft writes a
              Python file. Running <code>python build_task.py</code> creates a
              new folder without overwriting earlier attempts. It preserves
              unfinished fields.
            </p>
          </details>
        </div>
        <div className={s.panel}>
          <small>
            {writing ? "Task author" : "Python lab"} &nbsp; / &nbsp;{" "}
            {writing ? "Agent-visible" : "Private review"}
          </small>
          <h2>{title}</h2>
          <p>{prompt}</p>
          {last && (
            <div className={w.opening}>
              {draft.instruction || "Your opening from 1.1 is still blank."}
            </div>
          )}
          <div className={s.editor}>
            <div className={s.file}>
              <strong>
                {writing
                  ? "instruction.md"
                  : i === 1
                    ? "review/reproduce.py"
                    : "review/variance_probe.py"}
              </strong>
              <span>{status}</span>
            </div>
            <textarea
              aria-label={title}
              className={writing ? w.prose : undefined}
              value={text}
              placeholder={
                last
                  ? "Add the acceptance criteria…"
                  : "Write the task the agent will receive…"
              }
              rows={writing ? 6 : Math.max(5, text.split("\n").length + 1)}
              disabled={!!busy || status === "Opening…"}
              spellCheck={writing}
              onChange={(e) => edit(field, e.target.value)}
              onKeyDown={(e) => {
                if (!writing && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                }
              }}
            />
          </div>
          {i === 0 && (
            <div className={w.review}>
              <strong>Read it back as a reviewer</strong>
              <p>
                Imagine a patch that drops the entire second batch. Does your
                wording rule it out? If it could still pass, add the behavior
                you need from sensor B.
              </p>
            </div>
          )}
          <details>
            <summary>Hint</summary>
            <p>{hint}</p>
          </details>
          <details>
            <summary>Worked example</summary>
            <pre>{reference[field]}</pre>
            {writing && (
              <p>
                {i === 0
                  ? "This states a deliverable and two observable obligations. Naming a private helper would give away a repair strategy."
                  : "Every requirement has a corresponding observation. The numeric examples stay in the private review."}
              </p>
            )}
          </details>
          {i > 0 && (
            <>
              <div className={w.run}>
                <button
                  disabled={status === "Opening…"}
                  onClick={() => {
                    if (busy) {
                      stop.current?.();
                      stop.current = null;
                      loading("");
                    } else run();
                  }}
                >
                  {busy ? "Stop" : last ? "Run baseline" : "Run Python"}
                </button>
                <span>{busy || "scikit-learn 1.6.1 · browser"}</span>
              </div>
              <div aria-live="polite">{result && <pre>{result}</pre>}</div>
            </>
          )}
          {last && (
            <>
              <h2>Private decision</h2>
              <p>
                What capability does this task measure? Which shortcut would a
                weaker grader reward? Explain the limit of your evidence.
              </p>
              <div className={s.editor}>
                <textarea
                  className={w.prose}
                  rows={5}
                  aria-label="Private decision"
                  value={draft.rationale}
                  placeholder="For the evaluator only…"
                  onChange={(e) => edit("rationale", e.target.value)}
                />
              </div>
              <details>
                <summary>Worked decision</summary>
                <p>{reference.rationale}</p>
              </details>
              <details>
                <summary>Review the agent’s complete brief</summary>
                <pre>{brief(draft)}</pre>
              </details>
              <div className={w.review}>
                <strong>Before creating an environment</strong>
                <p>
                  Save the draft. You still need a verified reference repair and
                  independent review before using this task for training. Public
                  issues may be in model training data.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
