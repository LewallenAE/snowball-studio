"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  bloomLevels,
  caissonHash,
  type CaissonView as View,
} from "../lib/caisson-types";
import styles from "./caisson-qualifications.module.css";
type Action =
  { action: "advance" | "review" } | { action: "submit"; reasoning: string };
const endpoint = "/api/caisson";
function readLocation() {
  const id = caissonHash.exec(window.location.hash)?.[1];
  return id?.startsWith("s") ? id : "";
}
function saveLocation(id: string) {
  window.history.replaceState(window.history.state, "", "#caisson-" + id);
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

export function CaissonQualifications({
  sidebar,
}: {
  sidebar: HTMLDivElement | null;
}) {
  const [answer, setAnswer] = useState("");
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState("Loading curriculum…");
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
    setStatus("Loading subprocess…");
    try {
      const fetchView = async (value: string) => {
        const result = await fetch(
          endpoint + (value ? "?q=" + encodeURIComponent(value) : ""),
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        return { result, body: await result.json() };
      };
      let response = await fetchView(id);
      if ([403, 404, 409, 423].includes(response.result.status) && id !== "") {
        response = await fetchView("");
      }
      if (!response.result.ok || !isView(response.body)) {
        throw new Error(
          response.body?.error || "Caisson could not load. Try again.",
        );
      }
      // An old in-flight load cannot overwrite a newer navigation or sign-in.
      if (controller.signal.aborted) return;
      setView(response.body);
      setAnswer("");
      setStatus(response.body.session.history.at(-1)?.text ?? "");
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
      if (caissonHash.test(window.location.hash)) void load(readLocation());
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
          subprocessId: session.id,
          version: session.version,
          ...(action.action === "submit"
            ? { fixtureId: session.fixture?.id }
            : {}),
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
      setAnswer("");
      setStatus(body.reply ?? "Progress saved.");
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
  const current = view?.board.find((stage) => stage.id === session?.stageId);
  return (
    <section className={styles.panel} aria-label="Caisson curriculum">
      {sidebar &&
        view &&
        createPortal(
          <nav aria-label="Caisson roadmap">
            {view.board.map((stage, index) => (
              <details key={stage.id} open={current?.id === stage.id}>
                <summary>
                  Stage {index + 1} · {stage.title}
                </summary>
                {stage.subprocesses.map((item, i) => (
                  <button
                    key={item.id}
                    disabled={busy || item.status === "locked"}
                    aria-pressed={session?.id === item.id}
                    onClick={() => void load(item.id, true)}
                  >
                    {index + 1}.{i + 1} {item.title ?? "Locked"}
                    {item.status === "qualified" && " ✓"}
                  </button>
                ))}
              </details>
            ))}
          </nav>,
          sidebar,
        )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => void load(session?.id ?? readLocation())}>
            Reload subprocess
          </button>
        </p>
      )}
      <p role="status">{status}</p>
      {view && current && session && (
        <>
          <small aria-label="Breadcrumb">
            Stage {view.board.indexOf(current) + 1} · {current.title} /{" "}
            {session.title}
          </small>
          <h1 ref={heading} tabIndex={-1}>
            {session.title}
          </h1>
          <ol className={styles.steps} aria-label="Bloom tiers">
            {bloomLevels.map((level, i) => (
              <li
                key={level}
                aria-current={
                  level === session.level && session.phase !== "complete"
                    ? "step"
                    : undefined
                }
              >
                {i + 1} {level}
              </li>
            ))}
          </ol>
          {!view.canPractice && (
            <p>
              Sign in with a grading-enabled account to save progress and take
              interview gates.
            </p>
          )}
          {session.reference && (
            <article aria-label="Reference">
              <div>
                <h2>{session.level}</h2>
                <p>{session.reference}</p>
                <button
                  disabled={busy || !view.canPractice}
                  onClick={() => void send({ action: "advance" })}
                >
                  Hide Reference &amp; Start Drill
                </button>
              </div>
            </article>
          )}
          {session.fixture && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send({ action: "submit", reasoning: answer });
              }}
            >
              <h2>
                {session.phase === "interview"
                  ? session.level + " Interview Gate"
                  : session.level + " Drill"}
              </h2>
              <p className="whitespace-pre-wrap">{session.fixture.prompt}</p>
              <textarea
                aria-label="Your answer"
                rows={session.level === "Create" ? 12 : 5}
                value={answer}
                maxLength={8000}
                onChange={(event) => setAnswer(event.target.value)}
                disabled={busy || !view.canPractice}
              />
              <div className={styles.actions}>
                <button disabled={busy || !view.canPractice || !answer.trim()}>
                  Submit answer
                </button>
                <button
                  type="button"
                  disabled={busy || !view.canPractice}
                  onClick={() => void send({ action: "review" })}
                >
                  Review Reference
                </button>
              </div>
            </form>
          )}
          {session.phase === "complete" && (
            <h2>
              {session.completeTrack
                ? "Curriculum complete"
                : "Subprocess mastered"}
            </h2>
          )}
          {session.next && (
            <button
              disabled={busy}
              onClick={() => void load(session.next!, true)}
            >
              Open next subprocess
            </button>
          )}
          {session.history.length > 0 && (
            <details>
              <summary>Interview transcript</summary>
              {session.history.map((message, i) => (
                <p key={i}>
                  <strong>{message.role}</strong> {message.text}
                </p>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
