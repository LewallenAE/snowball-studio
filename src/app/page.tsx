"use client";
import Practice from "./practice";
import { useState } from "react";
import { chunks, modules } from "../content/tracks";
import { grade } from "../lib/leak-validator";
import type { Chunk, IsolatedTemplate } from "../content/types";
function Drill({ rep, n }: { rep: IsolatedTemplate; n: number }) {
  const [answer, set] = useState(""),
    [msg, show] = useState("");
  function check() {
    const result = grade(answer, rep.answer);
    show(result.passed ? "Matches the reference." : result.hint || "Try again");
  }
  return (
    <article>
      <small>DRILL 0{n}</small>
      <p>{rep.prompt}</p>
      <textarea
        aria-label={"Drill " + n}
        value={answer}
        spellCheck={false}
        onChange={(e) => {
          set(e.target.value);
          show("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) check();
        }}
      />
      <button disabled={!answer.trim()} onClick={check}>
        Check syntax
      </button>{" "}
      <output>{msg}</output>
      <details>
        <summary>Reference answer</summary>
        <pre>{rep.answer}</pre>
      </details>
    </article>
  );
}
export default function Review() {
  const [m, setModule] = useState(0),
    [u, setUnit] = useState(0),
    [step, setStep] = useState(0),
    [locked, setLocked] = useState<string[]>([]);
  const track = modules[m],
    unit = track.units[u],
    active = unit.chunks[step],
    boss = !active;
  function go(i: number, j = 0, k = 0) {
    setModule(i);
    setUnit(j);
    setStep(k);
    window.scrollTo(0, 0);
  }
  function jump(id: string) {
    const has = (t: typeof track) =>
      t.units.some((v) => v.chunks.some((c) => c.id === id));
    const i = has(track) ? m : modules.findIndex(has);
    if (i < 0) return;
    const j = modules[i].units.findIndex((v) =>
      v.chunks.some((c) => c.id === id),
    );
    go(
      i,
      j,
      modules[i].units[j].chunks.findIndex((c) => c.id === id),
    );
  }
  return (
    <>
      <header>
        <b>
          <svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true">
            {[0, 60, 120].map((n) => (
              <path
                key={n}
                transform={"rotate(" + n + " 18 18)"}
                stroke="currentColor"
                strokeWidth="2.6"
                fill="none"
                d="M18 1v34M12 5l6 6 6-6M12 31l6-6 6 6"
              />
            ))}
          </svg>
          Snowball Studio
        </b>
        <small>CURRICULUM REVIEW</small>
      </header>
      <main>
        <aside>
          <small>MODULES</small>
          {modules.map((t, i) => (
            <button key={t.id} aria-pressed={m === i} onClick={() => go(i)}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              {t.title}
            </button>
          ))}
          <nav key={m} aria-label="Unit steps">
            <small>{m === 0 ? "BUILD TICKETS · ONE GO REPO" : "UNITS"}</small>
            {track.units.map((v, j) => (
              <details key={v.title} open={u === j}>
                <summary>{v.title}</summary>
                {v.chunks.map((c, k) => (
                  <button
                    key={c.id}
                    aria-pressed={u === j && step === k}
                    onClick={() => go(m, j, k)}
                  >
                    {locked.includes(c.id) ? "✓ " : k + 1 + ". "}
                    {c.name}
                  </button>
                ))}
                <button
                  aria-pressed={u === j && boss}
                  onClick={() => go(m, j, v.chunks.length)}
                >
                  Unit Boss →
                </button>
              </details>
            ))}
          </nav>
        </aside>
        <section>
          <small>
            {unit.title} ·{" "}
            {boss ? "STAGE 4" : step + 1 + " / " + unit.chunks.length}
          </small>
          {boss ? (
            <>
              <h1>Unit Boss</h1>
              <p>{unit.boss.incident}</p>
              <ul>
                {unit.boss.criteria.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h1>{active.name}</h1>
              {active.requires.length > 0 && (
                <div>
                  Prerequisites{" "}
                  {active.requires.map((id) => (
                    <button className="link" key={id} onClick={() => jump(id)}>
                      {chunks.find((c) => c.id === id)?.name}
                    </button>
                  ))}
                </div>
              )}
              <pre>{active.syntax}</pre>
              <div className="risk">
                <strong>What Breaks in Production</strong>
                <p>{active.failureMode}</p>
              </div>
              <strong>Say It Out Loud</strong>
              <p>{active.interview}</p>
              <table>
                <thead>
                  <tr>
                    <th>Construct</th>
                    <th>Exact Type / Role</th>
                    <th>Engineering Purpose &amp; Consequence</th>
                  </tr>
                </thead>
                <tbody>
                  {active.tokens.map((t) => (
                    <tr key={t.token}>
                      <td>
                        <code>{t.token}</code>
                      </td>
                      <td>{t.role}</td>
                      <td>{t.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h2>Stage 2 · Isolated Practice</h2>
              {active.reps.map((rep, i) => (
                <Drill key={active.id + i} rep={rep} n={i + 1} />
              ))}
            </>
          )}
          <Practice
            key={m + "-" + u + "-" + step}
            chunk={(active ?? unit.chunks.at(-1)!).id}
            boss={boss}
            sprint={m === 0}
            setLocked={setLocked}
          />
          {!boss ? (
            <button onClick={() => go(m, u, step + 1)}>
              Next · {unit.chunks[step + 1]?.name ?? "Unit Boss"} →
            </button>
          ) : (
            track.units[u + 1] && (
              <button onClick={() => go(m, u + 1)}>
                Next · {track.units[u + 1].title} →
              </button>
            )
          )}
        </section>
      </main>
    </>
  );
}
