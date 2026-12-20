"use client";
import { useState } from "react";
type Drill = {
  id: string;
  prompt: string;
  passed: boolean | null;
  feedback?: { advice: string };
  answer?: string;
};
export default function Practice({
  chunk,
  password,
  setPassword,
}: {
  chunk: string;
  password: string;
  setPassword: (v: string) => void;
}) {
  const [drills, list] = useState<Drill[]>([]),
    [id, pick] = useState(""),
    [answer, write] = useState(""),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [model, choose] = useState("");
  const active = drills.find((d) => d.id === id);
  async function run(action: string) {
    wait(true);
    show("");
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + password,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chunk,
          action,
          model,
          id,
          answer: action === "submit" ? answer : undefined,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        show(result.error);
        return;
      }
      if (action === "models") {
        setModels(result.models);
        choose(result.models[0] || "");
        if (!result.models.length)
          show("No models configured. Add a provider key and model in Vercel.");
        return;
      }
      if (action === "submit") {
        show(result.advice);
        list(
          drills.map((d) =>
            d.id === id
              ? { ...d, passed: result.passed, answer, feedback: result }
              : d,
          ),
        );
        return;
      }
      list(result.drills);
      pick(result.drills[0]?.id || "");
      write("");
      if (!result.drills.length)
        show("No saved drills yet. Generate one for this concept.");
    } catch {
      show("Request interrupted. Reload saved drills before retrying.");
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <small>PRIVATE PRACTICE · NEON</small>
      <h2>AI drills</h2>
      <p>
        Use your studio password here. Generated drills and attempts are saved
        for this concept.
      </p>
      <fieldset disabled={busy}>
        {models.length > 0 && (
          <label>
            Drill model
            <select
              aria-label="Drill model"
              value={model}
              onChange={(e) => choose(e.target.value)}
            >
              {models.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
        <input
          type="password"
          placeholder="Studio password"
          aria-label="Studio password"
          autoComplete="off"
          value={password}
          onChange={(e) => {
            setModels([]);
            choose("");
            setPassword(e.target.value);
            list([]);
            pick("");
            write("");
            show("");
          }}
        />
        <button disabled={!password} onClick={() => run("history")}>
          Saved drills
        </button>{" "}
        <button disabled={!password} onClick={() => run("generate")}>
          Generate drill
        </button>{" "}
        {password && (
          <button
            className="link"
            onClick={() => {
              setModels([]);
              choose("");
              setPassword("");
              list([]);
              pick("");
              write("");
              show("");
            }}
          >
            Lock
          </button>
        )}
        {active && (
          <>
            <select
              value={id}
              aria-label="Saved drills"
              onChange={(e) => {
                pick(e.target.value);
                write("");
                show("");
              }}
            >
              {drills.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.passed === null ? "New" : d.passed ? "Passed" : "Retry"} ·{" "}
                  {d.prompt.slice(0, 65)}
                </option>
              ))}
            </select>
            <p style={{ whiteSpace: "pre-line" }}>{active.prompt}</p>
            {active.answer && (
              <details>
                <summary>Last attempt</summary>
                <pre>{active.answer}</pre>
                {active.feedback?.advice}
              </details>
            )}
            <textarea
              aria-label="AI drill answer"
              maxLength={5000}
              value={answer}
              onChange={(e) => write(e.target.value)}
              spellCheck={false}
            />
            <button disabled={!answer.trim()} onClick={() => run("submit")}>
              Check and save
            </button>
          </>
        )}
        <button
          type="button"
          className="link"
          disabled={!password}
          onClick={() => run("models")}
        >
          Load models
        </button>
      </fieldset>
      <output aria-live="polite">{busy ? "Working…" : message}</output>
    </article>
  );
}
