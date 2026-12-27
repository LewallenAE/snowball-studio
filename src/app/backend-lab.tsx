"use client";
import { BackendDocs } from "./backend-docs";
import { useEffect, useRef, useState } from "react";
import {
  scenario,
  validScenario,
  buildRep,
  skills,
  type Scenario,
} from "../lib/backend-reps";
import {
  startPythonRun,
  pythonCodeLimit,
  type PythonResult,
} from "../lib/python-runner";
import styles from "./backend-lab.module.css";

type Rep = {
  domain: Scenario;
  draft?: string;
  passed?: boolean;
  attempts?: number;
  ai?: boolean;
};
type State = { skill: number; history: Rep[][]; positions: number[] };
const initial = (): State => ({
  skill: 1,
  history: skills.map(() => [{ domain: scenario(0) }]),
  positions: skills.map(() => 0),
});
async function request(action: string, model?: string) {
  const res = await fetch("/api/practice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, model }),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Request failed");
  return body;
}
export function BackendLab({ scope }: { scope: string }) {
  const key = "snowball:backend:1:" + scope;
  const [state, set] = useState<State>(initial),
    [ready, load] = useState(false),
    [local, setLocal] = useState(true);
  const [result, show] = useState<PythonResult>(),
    [busy, work] = useState(""),
    [models, list] = useState<string[]>([]),
    [model, choose] = useState(""),
    [error, warn] = useState("");
  const stop = useRef<() => void>(() => {}),
    numbers = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved: State = JSON.parse(raw);
        if (
          saved.history.length === skills.length &&
          skills[saved.skill] &&
          saved.history.every(
            (h, i) =>
              h[saved.positions[i]] && h.every((r) => validScenario(r.domain)),
          )
        )
          set(saved);
      }
    } catch {
      setLocal(false);
    }
    load(true);
    if (scope !== "guest")
      request("models")
        .then((b) => {
          if (b.models?.length) {
            list(b.models);
            choose(b.models[0]);
          }
        })
        .catch(() => {});
    return () => stop.current();
  }, [scope, key]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        setLocal(false);
      }
  }, [state, key, ready]);
  const { skill, history, positions } = state,
    reps = history[skill],
    pos = positions[skill],
    rep = reps[pos],
    spec = buildRep(skill, rep.domain),
    source = rep.draft ?? spec.starter;
  function update(change: Partial<Rep>) {
    set({
      ...state,
      history: history.map((h, i) =>
        i !== skill
          ? h
          : h.map((r, j) => (j === pos ? { ...r, ...change } : r)),
      ),
    });
  }
  function move(target: number, index: number, domain?: Scenario) {
    show(undefined);
    warn("");
    const next = history.map((h, i) =>
      i !== target || index < h.length
        ? h
        : [
            ...h,
            {
              domain: domain ?? scenario(h.filter((r) => !r.ai).length),
              ai: !!domain,
            },
          ],
    );
    set({
      skill: target,
      positions: positions.map((v, i) => (i === target ? index : v)),
      history: next,
    });
  }
  async function generate() {
    work("Generating…");
    warn("");
    try {
      const { scenario: d } = await request("backend_spec", model);
      if (
        !validScenario(d) ||
        reps.some(
          (r) =>
            JSON.stringify(r.domain) === JSON.stringify(d) ||
            (r.domain.entity === d.entity && r.domain.action === d.action),
        )
      )
        throw Error("No new workflow returned. Try again.");
      move(skill, reps.length, d);
    } catch (e) {
      warn(e instanceof Error ? e.message : "Unable to generate a spec.");
    } finally {
      work("");
    }
  }
  function run() {
    if (busy || !source.trim()) return;
    work("Loading Python…");
    show(undefined);
    warn("");
    stop.current = startPythonRun(
      {
        source,
        anyPair: false,
        backend: true,
        checks: spec.checks.map((c) => c.code),
      },
      () => work("Running…"),
      (res) => {
        work("");
        show(res);
        if (
          res.error &&
          !/SyntaxError|IndentationError|TabError/.test(res.error)
        )
          return;
        const passed =
          !res.error &&
          res.cases.length === spec.checks.length &&
          res.cases.every((c) => c.passed);
        update({
          passed: rep.passed || passed,
          attempts: (rep.attempts ?? 0) + 1,
        });
      },
    );
  }
  function edit(value: string) {
    show(undefined);
    update({ draft: value });
  }
  if (!ready) return null;
  const count = result?.cases.filter((c) => c.passed).length ?? 0;
  return (
    <div className={styles.lab}>
      <div className={styles.top}>
        <h1>Python backend</h1>
        <span>
          {reps.filter((r) => r.passed).length} completed in this skill
        </span>
      </div>
      <div className={styles.tabs}>
        {skills.map((label, i) => (
          <button
            key={label}
            disabled={!!busy}
            aria-pressed={skill === i}
            onClick={() => move(i, positions[i])}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.layout}>
        <div className={styles.panel}>
          <div className={styles.strip}>
            <span>
              Specification {pos + 1}
              {rep.ai ? " · AI" : ""}
            </span>
            <div>
              <button
                disabled={!!busy || !pos}
                onClick={() => move(skill, pos - 1)}
              >
                Previous
              </button>
              <button disabled={!!busy} onClick={() => move(skill, pos + 1)}>
                Next spec →
              </button>
            </div>
          </div>
          <div className={styles.body}>
            <h2>{spec.title}</h2>
            <code>{spec.contract}</code>
            <ul>
              {spec.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <BackendDocs skill={skill} domain={rep.domain} />
            <div className={styles.tests}>
              <strong>Checks</strong>
              <span aria-live="polite">
                {result?.cases.length
                  ? count + " / " + spec.checks.length + " passed"
                  : rep.passed
                    ? "Previously passed"
                    : spec.checks.length + " cases"}
              </span>
            </div>
            {spec.checks.map((c, i) => {
              const item = result?.cases[i];
              return (
                <details key={skill + "-" + pos + "-" + i}>
                  <summary>
                    <i data-pass={item?.passed}>
                      {item ? (item.passed ? "✓" : "×") : "○"}
                    </i>
                    {c.name}
                  </summary>
                  {item?.error && <pre role="alert">{item.error}</pre>}
                  <pre>{c.code}</pre>
                </details>
              );
            })}
          </div>
          {models.length > 0 && (
            <div className={styles.ai}>
              <select
                aria-label="Generation model"
                disabled={!!busy}
                value={model}
                onChange={(e) => choose(e.target.value)}
              >
                {models.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <button disabled={!!busy} onClick={generate}>
                New AI spec
              </button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className={styles.panel}>
          <div className={styles.strip}>
            <code>{spec.file}</code>
            <button
              disabled={!!busy || source === spec.starter}
              onClick={() => {
                if (confirm("Reset this draft to the starter code?"))
                  edit(spec.starter);
              }}
            >
              Reset code
            </button>
          </div>
          <div className={styles.editor} key={skill + "-" + pos}>
            <div aria-hidden="true" ref={numbers}>
              {source
                .split("\n")
                .map((_, i) => i + 1)
                .join("\n")}
            </div>
            <textarea
              aria-label="Python editor"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
              value={source}
              readOnly={!!busy}
              maxLength={pythonCodeLimit}
              onScroll={(e) => {
                if (numbers.current)
                  numbers.current.scrollTop = e.currentTarget.scrollTop;
              }}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (busy) return;
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                  return;
                }
                if (e.key !== "Enter" && (e.key !== "Tab" || e.shiftKey))
                  return;
                const el = e.currentTarget,
                  start = el.selectionStart,
                  end = el.selectionEnd;
                const line = source.slice(0, start).split("\n").at(-1) ?? "";
                const insert =
                  e.key === "Tab"
                    ? "    "
                    : "\n" +
                      (line.match(/^ */)?.[0] ?? "") +
                      (line.trimEnd().endsWith(":") ? "    " : "");
                e.preventDefault();
                const value =
                  source.slice(0, start) + insert + source.slice(end);
                if (value.length <= pythonCodeLimit) {
                  edit(value);
                  requestAnimationFrame(() =>
                    el.setSelectionRange(
                      start + insert.length,
                      start + insert.length,
                    ),
                  );
                }
              }}
            />
          </div>
          <div className={styles.strip}>
            <span>
              {rep.attempts ?? 0} attempts ·{" "}
              {local ? "Saved locally" : "Storage unavailable"}
            </span>
            <button
              className={styles.run}
              disabled={!!busy || !source.trim()}
              onClick={run}
            >
              {busy || "Run tests"}
            </button>
          </div>
          <div className={styles.log} aria-live="polite">
            {busy ||
              result?.error ||
              (!result
                ? "Ctrl / ⌘ + Enter to run tests"
                : count === spec.checks.length
                  ? "All checks passed."
                  : result.cases.find((c) => !c.passed)?.error ||
                    "Check the failed cases.")}
            {result?.output && <pre>{result.output}</pre>}
          </div>
        </div>
      </div>
    </div>
  );
}
