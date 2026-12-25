"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import styles from "./caisson-qualifications.module.css";
import type { CaissonView as View, Verdict } from "../lib/caisson-types";

const stages = [
  ["demo", "Demo"],
  ["guided", "Guided Rep"],
  ["cold", "Cold Reps"],
  ["qualify", "Qualify"],
  ["carry", "Carry Forward"],
] as const;
const verdicts = ["PASS", "FAIL", "UNSCORED"] as const;
type Session = View["session"];
type Drill = NonNullable<Session["fixture"]>;
type Action =
  | { action: "advance" | "hint" }
  | {
      action: "submit";
      verdict: Verdict;
      evidence: string[];
      reasoning: string;
    };

const storageKey = "snowball:caisson:active-qualification";
const endpoint = "/api/caisson";

function readLocation() {
  const hash = /^#caisson-(Q01|Q02)$/.exec(window.location.hash);
  if (hash) return hash[1];
  try {
    return localStorage.getItem(storageKey) === "Q02" ? "Q02" : "Q01";
  } catch {
    return "Q01";
  }
}

function saveLocation(id: string) {
  try {
    localStorage.setItem(storageKey, id);
  } catch {
    // Shareable URL still preserves the selection when storage is blocked.
  }
  if (window.location.hash !== "#caisson-" + id) {
    window.history.replaceState(window.history.state, "", "#caisson-" + id);
  }
}

function isView(value: unknown): value is View {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<View>;
  return (
    Array.isArray(data.board) &&
    !!data.session &&
    typeof data.session.version === "number" &&
    Array.isArray(data.session.history) &&
    Array.isArray(data.session.weakSpots) &&
    typeof data.canPractice === "boolean"
  );
}

function Fixture({
  drill,
  busy,
  canPractice,
  submit,
  hint,
}: {
  drill: Drill;
  busy: boolean;
  canPractice: boolean;
  submit: (action: Action) => void;
  hint: () => void;
}) {
  const [verdict, setVerdict] = useState<Verdict>();
  const [evidence, setEvidence] = useState<string[]>([]);
  const [reasoning, setReasoning] = useState("");
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !busy &&
      canPractice &&
      verdict &&
      evidence.length &&
      reasoning.trim()
    ) {
      submit({
        action: "submit",
        verdict,
        evidence,
        reasoning: reasoning.trim(),
      });
    }
  }
  return (
    <form className={styles.drill} onSubmit={onSubmit}>
      <h4>{drill.title}</h4>
      <p className={styles.preserve}>{drill.prompt}</p>
      {drill.practiceBuild && (
        <div className={styles.localBuild}>
          <h5>Build it in a blank editor</h5>
          <p>
            <strong>File:</strong> <code>{drill.practiceBuild.file}</code>
          </p>
          <p className={styles.preserve}>{drill.practiceBuild.task}</p>
          <pre>
            <code>{drill.practiceBuild.verify}</code>
          </pre>
          <p>
            Run the Python build locally. This page checks the verdict and
            evidence you submit, not your local code.
          </p>
        </div>
      )}
      <fieldset disabled={busy || !canPractice}>
        <legend>1 · Choose your verdict</legend>
        <div className={styles.verdicts}>
          {verdicts.map((item) => (
            <label key={item}>
              <input
                type="radio"
                name={`caisson-verdict-${drill.id}`}
                checked={verdict === item}
                onChange={() => setVerdict(item)}
              />
              {item}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={busy || !canPractice}>
        <legend>2 · Select the evidence that supports your verdict</legend>
        {drill.evidence.map((item) => (
          <label key={item} className={styles.evidence}>
            <input
              type="checkbox"
              checked={evidence.includes(item)}
              onChange={(event) =>
                setEvidence((prev) =>
                  event.target.checked
                    ? [...prev, item]
                    : prev.filter((value) => value !== item),
                )
              }
            />
            <code>{item}</code>
          </label>
        ))}
      </fieldset>
      <label className={styles.reasoningLabel}>
        3 · Defend your verdict in your own words
        <textarea
          rows={3}
          value={reasoning}
          maxLength={1000}
          disabled={busy || !canPractice}
          placeholder="Explain what the evidence proves, not just what the output says."
          onChange={(event) => setReasoning(event.target.value)}
        />
      </label>
      <div className={styles.actions}>
        <button
          type="submit"
          disabled={
            busy ||
            !canPractice ||
            !verdict ||
            !evidence.length ||
            !reasoning.trim()
          }
        >
          Submit rep
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={busy || !canPractice}
          onClick={hint}
        >
          Ask for an in-scope hint
        </button>
      </div>
    </form>
  );
}

function Demo({
  cards,
  advance,
  busy,
  canPractice,
}: {
  cards: NonNullable<Session["demo"]>;
  advance: () => void;
  busy: boolean;
  canPractice: boolean;
}) {
  const [index, setIndex] = useState(0);
  const card = cards[index];
  if (!card) return null;
  const last = index === cards.length - 1;
  return (
    <div className={styles.demo}>
      <small>
        DEMO {index + 1} / {cards.length}
      </small>
      <h4>{card.title}</h4>
      <p className={styles.preserve}>{card.explanation}</p>
      <pre tabIndex={0} aria-label="Worked Python example">
        <code>{card.code}</code>
      </pre>
      <p className={styles.predict}>
        <strong>Predict:</strong> {card.predict}
      </p>
      <div className={styles.actions}>
        {index > 0 && (
          <button
            type="button"
            className={styles.secondary}
            onClick={() => setIndex(index - 1)}
          >
            Previous demo
          </button>
        )}
        {last ? (
          <button
            type="button"
            disabled={busy || !canPractice}
            onClick={advance}
          >
            Start guided reps
          </button>
        ) : (
          <button type="button" onClick={() => setIndex(index + 1)}>
            Next demo
          </button>
        )}
      </div>
    </div>
  );
}

export function CaissonQualifications() {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState("Loading qualifications…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async (id: string, remember = false) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setStatus("Loading qualification…");
    try {
      const fetchView = async (value: string) => {
        const result = await fetch(
          endpoint + "?q=" + encodeURIComponent(value),
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        return { result, body: await result.json() };
      };
      let response = await fetchView(id);
      if (
        [403, 404, 409, 423].includes(response.result.status) &&
        id !== "Q01"
      ) {
        response = await fetchView("Q01");
      }
      if (!response.result.ok || !isView(response.body)) {
        throw new Error(
          response.body?.error || "Caisson could not load. Try again.",
        );
      }
      // An old in-flight load cannot overwrite a newer navigation or sign-in.
      if (controller.signal.aborted) return;
      setView(response.body);
      setStatus("");
      saveLocation(response.body.session.id);
      if (remember) requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error ? err.message : "Caisson could not load.",
        );
        setStatus("");
      }
    } finally {
      if (pending.current === controller) {
        setBusy(false);
        pending.current = null;
      }
    }
  }, []);

  useEffect(() => {
    function onHashChange() {
      if (/^#caisson(?:-Q0[12])?$/.test(window.location.hash))
        void load(readLocation());
    }
    void load(readLocation());
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      const controller = pending.current;
      pending.current = null;
      controller?.abort();
    };
  }, [load]);

  async function send(action: Action) {
    if (pending.current || !view?.canPractice) return;
    const { session } = view;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setStatus(
      action.action === "submit" ? "Checking your rep…" : "Saving progress…",
    );
    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          ...action,
          qualificationId: session.id,
          version: session.version,
          fixtureId: session.fixture?.id,
        }),
      });
      const body: unknown = await result.json();
      if (controller.signal.aborted) return;
      if (result.status === 409) {
        await load(session.id);
        setStatus(
          "Session refreshed. Review the current stage before trying again.",
        );
        return;
      }
      if (!result.ok || !isView(body)) {
        const message = (body as { error?: string } | null)?.error;
        throw new Error(
          message || "Caisson could not save this rep. Try again.",
        );
      }
      setView(body);
      setStatus(
        body.reply ||
          (body.session.completed
            ? "Qualification passed."
            : "Progress saved."),
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Caisson could not save this rep.",
        );
        setStatus("");
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  const session = view?.session;
  const current = view?.board.find((item) => item.id === session?.id);
  const activeStep = stages.findIndex(([id]) => id === session?.stage);
  const next = session?.completed
    ? view?.board.find(
        (item) =>
          item.status === "available" && item.unlocked && !item.completed,
      )
    : null;
  return (
    <section
      className={styles.panel}
      aria-label="Caisson qualification lane"
      id="caisson"
    >
      <div className={styles.masthead}>
        <small>CAISSON · QUALIFICATION TRACK</small>
        <h2>RL Environment &amp; Eval Engineering</h2>
        <p>
          One SQLite import-and-reconcile repo, twelve qualifications. Learn one
          move, repeat it cold, then defend it with evidence.
        </p>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}{" "}
          <button
            className={styles.secondary}
            type="button"
            disabled={busy}
            onClick={() => void load(session?.id ?? readLocation())}
          >
            Reload qualification
          </button>
        </p>
      )}
      <p className={styles.status} role="status">
        {status}
      </p>
      {view && session && current && (
        <>
          <details className={styles.roadmap}>
            <summary>
              Qualification roadmap ·{" "}
              {view.board.filter((item) => item.completed).length} /{" "}
              {view.board.length} complete
            </summary>
            <ol>
              {view.board.map((item, index) => {
                const newPhase =
                  index === 0 || view.board[index - 1]?.phase !== item.phase;
                return (
                  <li key={item.id}>
                    {newPhase && <p className={styles.phase}>{item.phase}</p>}
                    <button
                      type="button"
                      className={styles.roadmapButton}
                      aria-current={item.id === current.id ? "step" : undefined}
                      disabled={busy || !item.unlocked}
                      onClick={() => void load(item.id, true)}
                    >
                      <strong>{item.id}</strong>
                      <span>{item.title}</span>
                      <em>
                        {item.completed
                          ? "Passed"
                          : item.status === "coming_soon"
                            ? "Coming soon · Locked"
                            : item.unlocked
                              ? "Open"
                              : "Locked"}
                      </em>
                    </button>
                  </li>
                );
              })}
            </ol>
          </details>
          <div className={styles.workspace}>
            <div className={styles.practice}>
              <h3 ref={heading} tabIndex={-1}>
                {current.id} · {current.title}
              </h3>
              <ol className={styles.stepper} aria-label="Qualification stages">
                {stages.map(([id, label], index) => (
                  <li
                    key={id}
                    aria-current={index === activeStep ? "step" : undefined}
                    data-complete={index < activeStep || session.completed}
                  >
                    <span aria-hidden="true">
                      {index < activeStep || session.completed
                        ? "✓"
                        : index + 1}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>
              {!view.canPractice && (
                <p className={styles.account}>
                  Demo mode. Sign in to submit reps and save qualification
                  progress.
                </p>
              )}
              {session.stage === "demo" && session.demo && (
                <Demo
                  key={session.id}
                  cards={session.demo}
                  advance={() => void send({ action: "advance" })}
                  busy={busy}
                  canPractice={view.canPractice}
                />
              )}
              {session.fixture && (
                <>
                  <p className={styles.counter}>
                    Rep {session.step} / {session.total}
                  </p>
                  <Fixture
                    key={session.id + ":" + session.fixture.id}
                    drill={session.fixture}
                    busy={busy}
                    canPractice={view.canPractice}
                    submit={(action) => void send(action)}
                    hint={() => void send({ action: "hint" })}
                  />
                </>
              )}
              {session.stage === "carry" && (
                <div className={styles.demo}>
                  <h4>
                    {session.completed
                      ? "Qualification passed"
                      : "Carry this forward"}
                  </h4>
                  <p>{session.carryForward}</p>
                  {next && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void load(next.id, true)}
                    >
                      Start {next.id} →
                    </button>
                  )}
                  {!session.completed && (
                    <button
                      type="button"
                      disabled={busy || !view.canPractice}
                      onClick={() => void send({ action: "advance" })}
                    >
                      Mark carry-forward reviewed
                    </button>
                  )}
                </div>
              )}
            </div>
            <section
              className={styles.mentor}
              aria-label="Qualification mentor"
            >
              <small>QUALIFICATION MENTOR</small>
              <h3>Evidence review</h3>
              <p>
                {stages[activeStep]?.[1]} · {session.weakSpots.length} weak{" "}
                {session.weakSpots.length === 1 ? "spot" : "spots"}
              </p>
              <p>
                This mentor reviews the current rep. For the Studio owner, the
                mentor also grades the interview explanation. General Ask Mentor
                chat is separate.
              </p>
              {session.weakSpots.length > 0 && (
                <details>
                  <summary>Review weak spots</summary>
                  <ul>
                    {session.weakSpots.map((spot) => (
                      <li key={spot}>{spot}</li>
                    ))}
                  </ul>
                </details>
              )}
              {view.grade?.missing_evidence.length ? (
                <div className={styles.grade}>
                  <strong>What to revisit</strong>
                  <ul>
                    {view.grade.missing_evidence.map((criterion) => (
                      <li key={criterion}>{criterion}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {session.history.length ? (
                <ol
                  className={styles.transcript}
                  aria-label="Qualification transcript"
                  role="log"
                  aria-live="polite"
                >
                  {session.history.map((message, index) => (
                    <li key={index} data-role={message.role}>
                      <strong>
                        {message.role === "learner" ? "You" : "Mentor"}
                      </strong>
                      <p className={styles.preserve}>{message.text}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>
                  No reps yet. Your verdicts, feedback, and hints will appear
                  here.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
