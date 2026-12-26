"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  artifact,
  drillRubric,
  drillStages,
  guide,
  interviewCommand,
  roadmap,
} from "../content/rl-interview";
import { FloatingMentor } from "./floating-mentor";
import styles from "./rl-interview-guide.module.css";

function inline(line: string): ReactNode[] {
  return line
    .split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g)
    .map((part, index) => {
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
        return <code key={index}>{part.slice(1, -1)}</code>;
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      const link = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(part);
      return link ? (
        <a key={index} href={link[2]}>
          {link[1]}
        </a>
      ) : (
        part
      );
    });
}

function GuideBody({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  const list = /^(?:- |\d+\. )/;
  const special = (line: string) =>
    !line.trim() || /^(?:```|# |## |### |> |\|)/.test(line) || list.test(line);
  while (i < lines.length) {
    const start = i;
    const line = lines[i++];
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (i < lines.length && lines[i] !== "```") code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push(
        <pre key={start}>
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (line.startsWith("### ")) {
      blocks.push(<h3 key={start}>{inline(line.slice(4))}</h3>);
    } else if (line.startsWith("## ")) {
      blocks.push(<h2 key={start}>{inline(line.slice(3))}</h2>);
    } else if (line.startsWith("# ")) {
      blocks.push(<h1 key={start}>{inline(line.slice(2))}</h1>);
    } else if (line.startsWith("> ")) {
      blocks.push(<blockquote key={start}>{inline(line.slice(2))}</blockquote>);
    } else if (line.startsWith("|")) {
      const split = (row: string) =>
        row
          .trim()
          .slice(1, -1)
          .split("|")
          .map((cell) => cell.trim());
      const head = split(line);
      if (/^\|(?:[ :\-|])+\|$/.test(lines[i] ?? "")) i++;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|"))
        rows.push(split(lines[i++]));
      blocks.push(
        <div className={styles.table} key={start}>
          <table>
            <thead>
              <tr>
                {head.map((cell, j) => (
                  <th key={j} scope="col">
                    {inline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, j) => (
                <tr key={j}>
                  {row.map((cell, k) => (
                    <td key={k}>{inline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (list.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const pattern = ordered ? /^\d+\. / : /^- /;
      const items = [line.replace(pattern, "")];
      while (i < lines.length && pattern.test(lines[i]))
        items.push(lines[i++].replace(pattern, ""));
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={start}>
          {items.map((item, j) => (
            <li key={j}>{inline(item)}</li>
          ))}
        </Tag>,
      );
    } else {
      const paragraph = [line];
      while (i < lines.length && !special(lines[i])) paragraph.push(lines[i++]);
      blocks.push(<p key={start}>{inline(paragraph.join(" "))}</p>);
    }
  }
  return blocks;
}

type Mode = "guide" | "code" | "coach" | "drill" | "artifact";

export function RlInterviewGuide() {
  const [module, selectModule] = useState<0 | 1>(0);
  const [mode, setMode] = useState<Mode>("guide");
  const [command, setCommand] = useState("");
  const [notice, setNotice] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [response, setResponse] = useState("");

  useEffect(() => {
    function restoreModule() {
      selectModule(location.hash.endsWith("-1") ? 1 : 0);
      setMode("guide");
    }
    restoreModule();
    addEventListener("hashchange", restoreModule);
    return () => removeEventListener("hashchange", restoreModule);
  }, []);

  function run(input: string) {
    const action = interviewCommand(input, module);
    if (action.kind === "locked") {
      setNotice(
        `Module ${action.module} is gated. This release contains only Modules 0 and 1.`,
      );
      return;
    }
    if (action.kind === "invalid") {
      setNotice(
        "Use NEXT, BUILD 0, BUILD 1, CODE 1, COACH 1, DRILL 1 or ARTIFACT 1.",
      );
      return;
    }
    setCommand("");
    setNotice("");
    setResponse("");
    setAnswers([]);
    if (action.kind === "guide") {
      selectModule(action.module);
      history.replaceState(history.state, "", `#rl-interview-${action.module}`);
    } else {
      selectModule(1);
      history.replaceState(history.state, "", "#rl-interview-1");
    }
    setMode(action.kind);
  }

  return (
    <section
      className={styles.guide}
      aria-label="RL Environment and Eval Interview Prep"
    >
      <small>CAISSON · INTERVIEW PREP</small>
      <nav aria-label="Interview modules" className={styles.controls}>
        {[0, 1].map((index) => (
          <button
            aria-pressed={mode === "guide" && module === index}
            key={index}
            onClick={() => run(`BUILD ${index}`)}
          >
            Module {index} · {roadmap[index]}
          </button>
        ))}
      </nav>
      <details>
        <summary>Roadmap · Modules 2–8 gated</summary>
        <ol start={2}>
          {roadmap.slice(2).map((title) => (
            <li key={title}>{title} · Locked</li>
          ))}
        </ol>
      </details>
      {mode === "guide" && <GuideBody source={guide[module]} />}
      {mode === "drill" && (
        <section>
          <h1>Module 1 · Mock interview</h1>
          {answers.length < drillStages.length ? (
            <>
              <p>
                Stage {answers.length + 1} of {drillStages.length}
              </p>
              <blockquote>{drillStages[answers.length]}</blockquote>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!response.trim()) return;
                  setAnswers((previous) => [...previous, response.trim()]);
                  setResponse("");
                }}
              >
                <label>
                  Your interview answer
                  <textarea
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    maxLength={6000}
                  />
                </label>
                <button disabled={!response.trim()}>Submit answer</button>
              </form>
            </>
          ) : (
            <>
              <h2>Self-review · Hiring-bar rubric</h2>
              <p>
                This browser drill does not assign a hiring level. Compare your
                recorded answers against each criterion, or bring them to the
                mentor for review.
              </p>
              <dl>
                {drillRubric.map(([level, criterion]) => (
                  <div key={level}>
                    <dt>
                      <strong>{level}</strong>
                    </dt>
                    <dd>{criterion}</dd>
                  </div>
                ))}
              </dl>
              <ol>
                {answers.map((answer, index) => (
                  <li key={index}>
                    <strong>{drillStages[index]}</strong>
                    <p>{answer}</p>
                  </li>
                ))}
              </ol>
              <button onClick={() => run("DRILL 1")}>Start a new mock</button>
            </>
          )}
        </section>
      )}
      {mode === "artifact" && (
        <section>
          <h1>Module 1 · Artifact drill</h1>
          <p>
            Review this evaluator and write a patch. Bring your findings and
            diff to the mentor for review.
          </p>
          <pre>
            <code>{artifact}</code>
          </pre>
          <label>
            Findings and patch
            <textarea
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              maxLength={12000}
            />
          </label>
        </section>
      )}
      {mode === "coach" && (
        <section>
          <h1>Module 1 · Guided build</h1>
          <p>
            Begin Ticket 1 only. Use the acceptance test below, then bring back
            your diff and pytest output. This does not reveal the solution.
          </p>
          <h2>Interface: verifiers/score.py</h2>
          <p>
            <code>score_rows(expected, observed)</code> returns a tuple of
            verdict and reward. Both inputs are tuples of account/amount pairs;{" "}
            <code>observed=None</code> means evidence is unavailable.
          </p>
          <pre>
            <code>{`from verifiers.score import score_rows

def test_exact_state():
    expected = (("a", 300), ("b", 500), ("legacy", 900))
    assert score_rows(expected, expected) == ("PASS", 1)
    assert score_rows(expected, (("legacy", 900),)) == ("FAIL", 0)
    near_miss = (("a", 300), ("c", 500), ("legacy", 900))
    assert score_rows(expected, near_miss) == ("FAIL", 0)
    assert score_rows(expected, None) == ("UNSCORED", None)`}</code>
          </pre>
          <p>
            Save as <code>tests/test_controls.py</code> and run{" "}
            <code>
              uv run --with pytest python -m pytest -q tests/test_controls.py
            </code>{" "}
            from the repository root. The test must initially fail because the
            verifier interface hasn’t been implemented.
          </p>
        </section>
      )}
      {mode === "code" && (
        <section>
          <h1>Module 1 · Code session</h1>
          <p>
            The full vertical slice is a separate, deliberate code session. Send{" "}
            <code>CODE 1</code> in the chat where you started this track for the
            complete build. Module 1 Section 8 is the target file tree and
            acceptance contract, not a completed container runtime.
          </p>
          <button onClick={() => run("BUILD 1")}>
            Open the build blueprint
          </button>
        </section>
      )}
      {mode !== "code" &&
        (mode !== "drill" || answers.length === drillStages.length) && (
          <FloatingMentor
            title={`RL Interview · Module ${module} · ${mode}`}
            target={{ kind: "rl-interview", module, practice: mode }}
          />
        )}
      <footer className={styles.footer}>
        <strong>
          State · Module {module} · {mode === "guide" ? "Full guide" : mode} ·
          Modules 2–8 gated
        </strong>
        <div className={styles.controls}>
          {["NEXT", "CODE 1", "COACH 1", "DRILL 1", "ARTIFACT 1"].map(
            (value) => (
              <button key={value} onClick={() => run(value)}>
                {value}
              </button>
            ),
          )}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            run(command);
          }}
        >
          <label htmlFor="rl-command">Command</label>
          <input
            id="rl-command"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            maxLength={30}
            placeholder="BUILD 1"
          />
          <button>Run command</button>
        </form>
        <p role="status">{notice}</p>
      </footer>
    </section>
  );
}
