"use client";
import Practice from "./practice";
import { useState } from "react";
import { chunks, tracks, express, finalBoss, plan } from "../content/tracks";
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
const titles = [
  ...tracks.map((t) => t.title),
  "Raven Idle Express",
  "Final Boss",
];
export default function Review() {
  const [password, setPassword] = useState("");
  const [moduleId, select] = useState(8),
    [id, open] = useState("dirs");
  const units =
    moduleId === 8
      ? [{ title: "Startup sequence", chunks: express, boss: null }]
      : (tracks[moduleId - 1]?.units ?? []);
  const active = chunks.find((c) => c.id === id)!;
  const unit = units.find((u) => u.chunks.includes(active));
  function navigate(m: number, c?: Chunk) {
    select(m);
    open(
      c?.id ??
        (m === 8 ? express : tracks[m - 1]?.units[0].chunks)?.[0]?.id ??
        "dirs",
    );
    window.scrollTo(0, 0);
  }
  function jump(c: Chunk) {
    navigate(
      tracks.find((t) => t.units.some((u) => u.chunks.includes(c)))!.id,
      c,
    );
  }
  const pos = unit?.chunks.indexOf(active) ?? 0;
  const next = unit?.chunks[pos + 1];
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
          {titles.map((t, i) => (
            <button
              key={t}
              aria-pressed={moduleId === i + 1}
              onClick={() => navigate(i + 1)}
            >
              <span>0{i + 1}</span>
              {t}
            </button>
          ))}
          <p>
            {chunks.length} concepts · {chunks.length * 2} drills
          </p>
          <p>Isolated drills are temporary. Private AI drills save to Neon.</p>
        </aside>
        <section>
          <small>
            0{moduleId} &nbsp; / &nbsp; {titles[moduleId - 1].toUpperCase()}
          </small>
          {moduleId === 9 ? (
            <>
              <h1>{finalBoss.title}</h1>
              <p>
                Sample assessment · Advanced requirements beyond this starter
                set
              </p>
              <article>
                {finalBoss.incident}
                <ul>
                  {finalBoss.criteria.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </article>
            </>
          ) : (
            <>
              <h1>{active.name}</h1>
              <select
                aria-label="Choose concept"
                value={id}
                onChange={(e) => open(e.target.value)}
              >
                {units.map((u) => (
                  <optgroup key={u.title} label={u.title}>
                    {u.chunks.map((c, i) => (
                      <option key={c.id} value={c.id}>
                        {i + 1}. {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p>
                Prerequisites &nbsp;
                {active.requires.length
                  ? active.requires.map((d) => (
                      <button
                        className="link"
                        key={d}
                        onClick={() => jump(plan([d]).at(-1)!)}
                      >
                        {chunks.find((c) => c.id === d)?.name}
                      </button>
                    ))
                  : "None"}
              </p>
              <pre>{active.syntax}</pre>
              <p>{active.interview}</p>
              <table>
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Role</th>
                    <th>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {active.tokens.map((t, i) => (
                    <tr key={i}>
                      <td>
                        <code>{t.token}</code>
                      </td>
                      <td>{t.kind}</td>
                      <td>{t.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h2>Isolated practice</h2>
              {active.reps.map((rep, i) => (
                <Drill key={id + i} rep={rep} n={i + 1} />
              ))}
              <Practice
                key={active.id}
                chunk={active.id}
                password={password}
                setPassword={setPassword}
              />
              {next && (
                <button onClick={() => navigate(moduleId, next)}>
                  Next · {next.name} →
                </button>
              )}
              {unit?.boss && (
                <article>
                  <small>UNIT BOSS · {unit.title.toUpperCase()}</small>
                  <p>{unit.boss.incident}</p>
                  <ul>
                    {unit.boss.criteria.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </article>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
