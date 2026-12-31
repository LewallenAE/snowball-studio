"use client";

import { practiceFor } from "../content/dsa";
import { concepts } from "./dsa-data";
import { PythonChecker } from "./python-checker";
import { useTabDraft } from "./tab-drafts";

type Props = {
  lesson: string;
  choice: ReturnType<typeof usePracticeProblem>;
  next?: string;
  advance: () => void;
  onLesson: (lesson: string) => void;
};

export function usePracticeProblem(lesson: string) {
  const items = practiceFor(lesson);
  const [selection, select, ready] = useTabDraft(
    "dsa-practice-selected",
    lesson,
  );
  const index = Math.max(
    0,
    items.findIndex((p) => p.title === selection),
  );
  return { items, index, problem: items[index], select, ready };
}

export function PythonPractice({
  lesson,
  choice,
  next,
  advance,
  onLesson,
}: Props) {
  const { items, index, problem, select, ready } = choice;
  const [history, save, loaded] = useTabDraft("dsa-practice-passed", lesson);
  if (!ready || !loaded) return <p role="status">Opening practice…</p>;
  const { title, example, prompt, checks, hint, solution, worked, draftId } =
    problem;
  const passed = new Set(
    history.split("\n").filter((t) => items.some((p) => p.title === t)),
  );
  const signature = solution
    .split("\n")
    .find((line) => line.startsWith("def solve("))!;
  const done = passed.has(title);
  function choose(i: number) {
    select(items[i].title);
  }
  function another() {
    const remaining = items.filter(
      (p) => p !== problem && !passed.has(p.title),
    );
    const pool = remaining.length
      ? remaining
      : items.filter((p) => p !== problem);
    select(pool[Math.floor(Math.random() * pool.length)].title);
  }
  function recordPass() {
    if (!done) save([...passed, title].join("\n"));
  }

  return (
    <article className="dslesson dspractice">
      <div className="dsbar dspractice-meta">
        <strong>{concepts[lesson].title}</strong>
        <span aria-live="polite">
          {passed.size} / {items.length} solved in this tab
        </span>
      </div>
      <div className="dsbar dspractice-choose">
        <select
          aria-label="Practice problem"
          value={title}
          onChange={(e) => select(e.target.value)}
        >
          {items.map((item, i) => (
            <option key={item.title} value={item.title}>
              {passed.has(item.title) ? "✓ " : ""}
              {i + 1}. {item.title}
            </option>
          ))}
        </select>
        <button disabled={!index} onClick={() => choose(index - 1)}>
          Previous
        </button>
        <button
          disabled={index + 1 === items.length}
          onClick={() => choose(index + 1)}
        >
          Next problem
        </button>
        <button onClick={another}>Shuffle</button>
      </div>
      <div key={draftId}>
        <h1>{title}</h1>
        <p>{prompt}</p>
        <pre className="ds-example" aria-label="Example">
          {example}
        </pre>
        <PythonChecker
          draftId={draftId}
          checks={checks}
          anyPair={worked?.anyPair}
          signature={signature}
          onPass={recordPass}
        />
        <details>
          <summary>Hint</summary>
          <p>{hint}</p>
        </details>
        {worked && (
          <details>
            <summary>Reasoning and trace</summary>
            <p>{worked.reasoning}</p>
            <p>{worked.trace}</p>
            <p>
              Review{" "}
              {worked.prerequisites.map(([id, skill]) => (
                <button key={id} className="link" onClick={() => onLesson(id)}>
                  {skill} ↗
                </button>
              ))}
            </p>
          </details>
        )}
        <details>
          <summary>Python solution</summary>
          <pre aria-label="Runnable Python solution">{solution}</pre>
          {worked && (
            <>
              <ol className="dsa-lines">
                {worked.lines.map(([line, why], i) => (
                  <li key={i}>
                    <code>{line.trim()}</code>
                    <span>{why}</span>
                  </li>
                ))}
              </ol>
              <p>{worked.cost}</p>
              <p>
                <strong>Common trap</strong> · {worked.trap}
              </p>
            </>
          )}
        </details>
      </div>
      <div className="dsbar dspractice-foot">
        {done && <strong className="pass">✓ Solved</strong>}
        {done && passed.size < items.length && (
          <button onClick={another}>Try an unsolved problem</button>
        )}
        <button className="solid" onClick={advance}>
          Next · {next ? concepts[next].title : "Unit Boss"} →
        </button>
      </div>
    </article>
  );
}
