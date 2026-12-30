"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { client } from "../../login";
import {
  lessons,
  names,
  prompt,
  speaker,
  type Turn,
} from "../../../lib/coaches";
import s from "./room.module.css";

type Model = { id: string; label: string };
type Progress = { turns: Turn[]; draft: string; started: boolean };
const empty = (): Progress => ({ turns: [], draft: "", started: false });
export default function Coaches() {
  const [day, choose] = useState(0);
  const [busy, setBusy] = useState(false);
  const session = client.useSession();
  const scope = session.data?.user?.id ?? "guest";
  return (
    <div className={s.room}>
      <div className={s.top}>
        <Link href="/#caisson">← Caisson</Link>
        <span>Two-coach practice</span>
      </div>
      <div className={s.grid}>
        <div className={s.menu}>
          <small>Interview sessions</small>
          {lessons.map((l, i) => (
            <button
              disabled={busy}
              key={l.title}
              aria-pressed={i === day}
              onClick={() => choose(i)}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {l.title}
            </button>
          ))}
        </div>
        <Room
          key={scope + ":" + day}
          storageKey={"caisson:coaches:v1:" + scope + ":" + day}
          {...{ busy, setBusy, day }}
        />
      </div>
    </div>
  );
}
function Room({
  storageKey,
  day,
  busy,
  setBusy,
}: {
  storageKey: string;
  day: number;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const [state, save] = useState(empty),
    [ready, setReady] = useState(false);
  const [auto, mode] = useState(false),
    [consent, allow] = useState(false);
  const [models, options] = useState<Model[]>([]),
    [selected, select] = useState<Record<string, string>>({});
  const [info, tell] = useState(""),
    [setup, message] = useState(""),
    [temp, temporary] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const { draft, turns, started } = state,
    count = turns.length,
    who = speaker(count),
    mine = who === "learner",
    unit = lessons[day];
  const hasBoth = ["openai", "gemini"].every((p) => selected[p]);
  useEffect(() => {
    try {
      const data = sessionStorage.getItem(storageKey);
      if (data) save(JSON.parse(data));
    } catch {
      temporary(true);
    }
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (ready)
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(state));
      } catch {
        temporary(true);
      }
  }, [ready, storageKey, state]);
  useEffect(() => {
    if (!auto) return;
    let ignore = false;
    message("Checking configured models…");
    fetch("/api/coaches", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (ignore) return;
        const list: Model[] = d.models ?? [];
        options(list);
        const first = (p: string) =>
          list.find((m) => m.id.startsWith(p + "/"))?.id ?? "";
        const openai = first("openai"),
          gemini = first("gemini");
        select({ openai, gemini });
        message(
          d.error ||
            (!openai || !gemini
              ? "Both OpenAI and Gemini need configured server credentials. Use your chats for now."
              : ""),
        );
      })
      .catch(() => {
        if (!ignore) message("Unable to load server models. Use your chats.");
      });
    return () => {
      ignore = true;
    };
  }, [auto]);
  useEffect(() => {
    if (count || started) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [count, started]);
  const manual = () => prompt(day, count, turns.slice(-8));
  async function submit() {
    if (busy) return;
    let next = [...turns];
    tell("");
    if (mine || !auto) {
      if (!draft.trim()) return;
      next.push({ who, text: draft.trim() });
      save({ turns: next, started: true, draft: "" });
    }
    if (!auto) return;
    if (!hasBoth || !consent) return;
    setBusy(true);
    try {
      for (let i = 0; i < 2 && speaker(next.length) !== "learner"; i++) {
        const coach = speaker(next.length);
        tell("Waiting for " + names[coach] + "…");
        const res = await fetch("/api/coaches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            day,
            count: next.length,
            recent: next.slice(-8),
            model: selected[coach],
            confirmApi: true,
          }),
        });
        const result = await res.json();
        if (!res.ok || !result.answer) {
          tell(result.error || "No response. Continue with your chats.");
          return;
        }
        next = [...next, { who: coach, text: result.answer }];
        save({ started: true, turns: next, draft: "" });
      }
      tell("");
    } catch {
      tell(
        "Connection interrupted. Saved replies are still here. Check usage before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  function exportText() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          "# " + unit.title + "\n\n",
          ...turns.map((t) => "## " + names[t.who] + "\n\n" + t.text + "\n\n"),
        ],
        { type: "text/markdown" },
      ),
    );
    a.download = "caisson-session-" + (day + 1) + ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <div className={s.lesson}>
        <small>Session 0{day + 1} / 07</small>
        <h1>{unit.focus}</h1>
        <div className={s.card}>
          <small>Worked example</small>
          <p>{unit.example}</p>
          <h2>A strong interview answer</h2>
          <blockquote>“{unit.answer}”</blockquote>
          <pre>{unit.code}</pre>
          <p>{unit.note}</p>
          <h2>Another angle</h2>
          <p>{unit.counter}</p>
        </div>
        <div className={s.card}>
          <small>Independent drill</small>
          <p>{unit.case}</p>
          <pre>{unit.trace}</pre>
          <strong>{unit.question}</strong>
          <details>
            <summary>Self-check after your attempt</summary>
            <p>{unit.check}</p>
          </details>
        </div>
      </div>
      <div className={s.pane}>
        <div className={s.bar}>
          <h2>Practice room</h2>
          <button
            className={s.link}
            disabled={busy || !count}
            onClick={exportText}
          >
            Save transcript
          </button>
        </div>
        <div className={s.tabs}>
          {["My chats", "Hosted API"].map((label, i) => (
            <button
              disabled={busy}
              key={label}
              aria-pressed={auto === !!i}
              onClick={() => {
                if (auto !== !!i) {
                  mode(!!i);
                  allow(false);
                  tell("");
                  options([]);
                  select({});
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {auto ? (
          <div className={s.warn}>
            <strong>Separate API billing</strong>
            <p>
              Each round sends up to eight recent turns to OpenAI and Google.
              Select models and approve before starting. No automatic retries.
            </p>
            {setup && <p>{setup}</p>}
            {hasBoth && (
              <>
                {["openai", "gemini"].map((p) => (
                  <label key={p}>
                    {p === "openai" ? "OpenAI" : "Gemini"}
                    <select
                      disabled={busy}
                      value={selected[p]}
                      onChange={(e) => {
                        select({ ...selected, [p]: e.target.value });
                        allow(false);
                      }}
                    >
                      {models
                        .filter((m) => m.id.startsWith(p + "/"))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={consent}
                    onChange={(e) => allow(e.target.checked)}
                  />{" "}
                  Allow billed calls for this session.
                </label>
              </>
            )}
          </div>
        ) : (
          <p className={s.dim}>
            Use your ChatGPT and Gemini subscriptions by copying each turn.
            Snowball makes no model calls in this mode.
          </p>
        )}
        {count > 0 && (
          <div className={s.feed} aria-live="polite">
            {turns.map((t, i) => (
              <div className={s.turn} key={i}>
                <small>
                  {t.text.startsWith("[Study ")
                    ? "Written example"
                    : names[t.who]}
                </small>
                {t.text
                  .split("```")
                  .map((part, k) =>
                    k % 2 ? (
                      <pre key={k}>{part.replace(/^\w*\n/, "")}</pre>
                    ) : (
                      <div key={k}>{part}</div>
                    ),
                  )}
              </div>
            ))}
            <div ref={bottom} />
          </div>
        )}
        {!started ? (
          <>
            <div className={s.pair}>
              <small>01 &nbsp; ChatGPT</small>Models a passing answer and walks
              through the Python.
            </div>
            <div className={s.pair}>
              <small>02 &nbsp; Gemini</small>Tests a different case and gives
              you one drill.
            </div>
            <button
              className={s.primary}
              disabled={!ready || busy || (auto && (!consent || !hasBoth))}
              onClick={() => {
                if (auto) void submit();
                else save({ ...state, started: true });
              }}
            >
              {auto ? "Start coaches · 2 API calls" : "Start with my chats"}
            </button>
            <button
              className={s.link}
              disabled={!ready || busy}
              onClick={() =>
                save({
                  started: true,
                  draft: "",
                  turns: [
                    { who: "openai", text: "[Study example] " + unit.answer },
                    {
                      who: "gemini",
                      text:
                        "[Study drill] " +
                        unit.counter +
                        "\n\n" +
                        unit.question,
                    },
                  ],
                })
              }
            >
              Use the written examples and try the drill
            </button>
          </>
        ) : (
          <>
            {!busy && (
              <h2>
                {mine
                  ? "Your turn"
                  : names[who] +
                    " · " +
                    (count % 3 === 0 ? "First coach" : "Second coach")}
              </h2>
            )}
            {!mine && !auto && (
              <>
                <p>
                  Copy the prompt into{" "}
                  <a
                    href={
                      who === "openai"
                        ? "https://chatgpt.com/"
                        : "https://gemini.google.com/app"
                    }
                    rel="noreferrer"
                    target="_blank"
                  >
                    {names[who]} ↗
                  </a>{" "}
                  and paste the reply below.
                </p>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(manual());
                      tell("Prompt copied.");
                    } catch {
                      tell("Select the text under View prompt to copy it.");
                    }
                  }}
                >
                  Copy {names[who]} prompt
                </button>
                <details>
                  <summary>View prompt</summary>
                  <textarea
                    aria-label="Prepared prompt"
                    readOnly
                    value={manual()}
                    onFocus={(e) => e.target.select()}
                  />
                </details>
              </>
            )}
            {(mine || !auto) && (
              <textarea
                disabled={busy}
                rows={5}
                maxLength={6000}
                aria-label={mine ? "Your answer" : "Coach reply"}
                placeholder={
                  mine
                    ? "Write your answer or Python here…"
                    : "Paste the reply from " + names[who] + "…"
                }
                value={draft}
                onChange={(e) => {
                  save({ ...state, draft: e.target.value });
                  tell("");
                }}
              />
            )}
            {auto && !mine && draft && (
              <p>
                Finish or clear the pasted reply in My chats before using the
                API.
              </p>
            )}
            <button
              className={s.primary}
              disabled={
                busy ||
                !ready ||
                (auto && (!hasBoth || !consent || (!mine && !!draft))) ||
                ((mine || !auto) && !draft.trim())
              }
              onClick={submit}
            >
              {busy
                ? "Coaching…"
                : auto
                  ? "Continue · " +
                    (count % 3 === 1 ? "1 API call" : "2 API calls")
                  : mine
                    ? "Prepare review"
                    : "Add reply"}
            </button>
            <button
              disabled={busy}
              className={s.link}
              onClick={() => {
                if (confirm("Clear this session’s replies and draft?")) {
                  save(empty());
                  allow(false);
                  tell("");
                }
              }}
            >
              Restart session
            </button>
          </>
        )}
        <div role="status">{info}</div>
        <p className={s.dim}>
          {temp
            ? "Storage unavailable. Save your transcript before leaving."
            : "Saved in this browser tab. Use sample data only."}
        </p>
      </div>
    </>
  );
}
