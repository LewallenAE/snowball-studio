"use client";
import { useState } from "react";
import { startup as u } from "../../content/tracks/idle-startup";
import { useReceipts } from "../usage";
import { Login } from "../login";
const all = u.concepts;
function Review({ concept }: { concept?: (typeof all)[number] }) {
  const [answer, set] = useState(""),
    [output, logs] = useState(""),
    [busy, wait] = useState(false),
    [msg, show] = useState(""),
    [checks, grade] = useState<{ pass: boolean; reason: string }[]>([]);
  const { view, record } = useReceipts();
  async function run() {
    wait(true);
    show("");
    grade([]);
    try {
      const result = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          concept
            ? { mode: "explain", concept: concept.id, answer }
            : { mode: "boss", code: answer, output },
        ),
      });
      const data = await result.json();
      if (data.calls)
        record(concept ? "Explanation" : "Boss review", data.calls);
      if (data.error) show(data.error);
      else grade(data.checks);
    } catch {
      show("Unable to retrieve assessment.");
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <small>{concept ? "EXPLAIN IT OUT LOUD" : "BOSS REVIEW"}</small>
      <p>
        {concept?.explain ||
          "Remove credentials. The reviewer evaluates pasted evidence without running it."}
      </p>
      <label>
        {concept ? "Your explanation" : "IDE Code"}
        <textarea
          disabled={busy}
          maxLength={concept ? 1500 : 24000}
          value={answer}
          onChange={(e) => {
            set(e.target.value);
            grade([]);
          }}
        />
      </label>
      {!concept && (
        <label>
          Terminal / Test Output
          <textarea
            disabled={busy}
            maxLength={12000}
            value={output}
            onChange={(e) => {
              logs(e.target.value);
              grade([]);
            }}
          />
        </label>
      )}
      <button
        disabled={busy || !answer.trim() || (!concept && !output.trim())}
        onClick={run}
      >
        {busy
          ? "Reviewing…"
          : concept
            ? "Grade explanation"
            : "Verify evidence"}
      </button>
      <output aria-live="polite">{msg}</output>
      {msg.includes("Sign in") && <Login />}
      {checks.length > 0 && (
        <h3>{checks.every((x) => x.pass) ? "Passed" : "Revise and retry"}</h3>
      )}
      {checks.map((x, i) => (
        <p key={i}>
          {i + 1}. {x.pass ? "Pass" : "Revise"} · {x.reason}
        </p>
      ))}
      {view}
    </article>
  );
}
export default function Page() {
  const [i, select] = useState(0),
    [done, lock] = useState<string[]>([]),
    [ticket, next] = useState(0),
    [draft, write] = useState("");
  const c = all[i],
    t = u.queue[ticket];
  const unlocked = (ids: string[]) => ids.every((id) => done.includes(id));
  const available =
    t &&
    t.concepts.every((name) =>
      all.some((x) => x.concept_name === name && done.includes(x.id)),
    );
  function move(j: number) {
    select(j);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header>
        <b>Snowball Studio</b>
        <small>TRACK 02 / CURRICULUM REVIEW</small>
      </header>
      <main className="review">
        <aside>
          <small>UNIT 01 · IDLE-ENGINE</small>
          {all.map((x, j) => (
            <button key={x.id} onClick={() => move(j)} aria-pressed={i === j}>
              {done.includes(x.id) ? "✓ " : ""}
              {x.concept_name}
            </button>
          ))}
          <button onClick={() => move(all.length)}>Tickets · {ticket}/5</button>
          <button onClick={() => move(all.length + 1)}>Boss incident</button>
        </aside>
        <section>
          <small>GO BACKEND &amp; POSTGRESQL</small>
          {c ? (
            <>
              <h1>{c.concept_name}</h1>
              <details>
                <summary>Unit scope and supplied code</summary>
                {u.baseline}
              </details>
              <pre>{c.example}</pre>
              <table>
                <thead>
                  <tr>
                    <th>Token / Clause</th>
                    <th>Exact Type / Construct</th>
                    <th>Engineering Purpose &amp; What Breaks Without It</th>
                  </tr>
                </thead>
                <tbody>
                  {c.clauses.map((r) => (
                    <tr key={r.clause}>
                      <td>
                        <code>{r.clause}</code>
                      </td>
                      <td>{r.construct}</td>
                      <td>{r.consequence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <article style={{ borderLeft: "3px solid #ffb078" }}>
                <small style={{ color: "#ffc28c" }}>
                  PRODUCTION FAILURE MODE
                </small>
                <p>{c.failure}</p>
              </article>
              <h2>Interview One-Liner</h2>
              <p>{c.interview}</p>
              <Review key={c.id} concept={c} />
              <button
                disabled={!unlocked(c.requires)}
                onClick={() => {
                  lock([...new Set([...done, c.id])]);
                  move(i + 1);
                }}
              >
                Lock in and continue →
              </button>
              {!unlocked(c.requires) && (
                <p>
                  Requires{" "}
                  {all
                    .filter((x) => c.requires.includes(x.id))
                    .map((x) => x.concept_name)
                    .join(", ")}
                </p>
              )}
            </>
          ) : i === all.length ? (
            <>
              <h1>Engineering tickets</h1>
              {!t ? (
                <button onClick={() => move(i + 1)}>Open boss incident</button>
              ) : available ? (
                <article key={ticket}>
                  <small>TICKET {ticket + 1} / 5</small>
                  <p>{t.incident}</p>
                  <p>{t.concepts.join(" · ")}</p>
                  <p>{t.supplied}</p>
                  <p>{t.task}</p>
                  <textarea
                    aria-label="Implementation"
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                  />
                  {draft.trim() && (
                    <details>
                      <summary>Compare with the worked solution</summary>
                      <pre>{t.reference}</pre>
                      <button
                        onClick={() => {
                          next(ticket + 1);
                          write("");
                        }}
                      >
                        Mark reviewed
                      </button>
                    </details>
                  )}
                </article>
              ) : (
                <p>Lock in {t.concepts.join(", ")} to open the next ticket.</p>
              )}
            </>
          ) : (
            <>
              <h1>Incident · Player store unavailable</h1>
              <p>{u.boss.incident}</p>
              <pre>{u.boss.files.join("\n")}</pre>
              <a style={{color:"#72e5cd"}} href="https://github.com/LewallenAE/snowball-studio/tree/review/idle-startup/fixtures/idle-startup">Open supplied test fixture ↗</a>
              {u.boss.criteria.map((r) => (
                <article key={r.check}>
                  {r.check}
                  <p>{r.evidence}</p>
                  <small>{r.coveredBy.join(" · ")}</small>
                </article>
              ))}
              {ticket === 5 && done.length === all.length ? (
                <Review />
              ) : (
                <p>
                  Review all five tickets and lock in every concept to submit
                  evidence.
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
