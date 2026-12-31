"use client";
import { redactBossOutput } from "../lib/boss-evidence";
import { groupGraders } from "../lib/grading-models";
import { useReceipts } from "./usage";
import {
  draftKey,
  readTabDraft,
  writeTabDraft,
  useTabDraft,
} from "./tab-drafts";
import { useState, useEffect } from "react";
import type { SavedProgress } from "../lib/levels";
type Drill = {
  id: string;
  prompt: string;
  batch_key: string;
  curated: boolean;
  passed: boolean | null;
  feedback?: { advice: string; graded_by?: string };
  answer?: string;
};
import { client } from "./login";
type Props = {
  chunk: string;
  boss: boolean;
  sprint: boolean;
  setSaved: (next: (previous: SavedProgress | null) => SavedProgress) => void;
};
type State = {
  drills: Drill[];
  canUseAI?: boolean;
  progress?: {
    locked_in: boolean;
    reps_completed: number;
    mistakes_count: number;
    next_review_at: string;
  };
  deficiencies: { mistake_type: string; advice: string }[];
  bossAssessment?: {
    report: {
      qualified: boolean;
      summary: string;
      criteria: { criterion: string; passed: boolean; note: string }[];
    };
  };
};
export default function Practice(props: Props) {
  const session = client.useSession();
  return (
    <article>
      <small>
        {props.boss ? "STAGE 4 · BOSS REVIEW" : "STAGE 3 · PRIVATE AI SNOWBALL"}
      </small>
      {session.data?.user.id ? (
        <Private
          key={session.data.user.id}
          userId={session.data.user.id}
          {...props}
        />
      ) : session.isPending ? (
        <p>Checking sign-in…</p>
      ) : (
        <p>Sign in or create an account in the header to save your progress.</p>
      )}
    </article>
  );
}
function Private({
  chunk,
  boss,
  sprint,
  setSaved,
  userId,
}: Props & { userId: string }) {
  const { record, view } = useReceipts();
  const [state, set] = useState<State>({ drills: [], deficiencies: [] }),
    [id, pick] = useState(""),
    [message, show] = useState(""),
    [grading, setGrading] = useState(false),
    [busy, wait] = useState(true),
    [model, choose] = useState(""),
    [models, setModels] = useState<string[]>([]);
  const scope = sprint ? "sprint" : "skill";
  const selectedKey = draftKey(
    "user:" + userId,
    "practice-selected",
    scope,
    chunk,
  );
  const [code, edit, codeReady] = useTabDraft("boss-code", scope, chunk);
  const [terminalOutput, output, outputReady] = useTabDraft(
    "boss-output",
    scope,
    chunk,
  );
  const [explanation, explain, explanationReady] = useTabDraft(
    "practice-explanation",
    scope,
    chunk,
  );
  const [rawAnswer, saveAnswer, answerReady] = useTabDraft(
    "practice-answer",
    scope,
    chunk,
    id,
  );
  const active = state.drills.find((d) => d.id === id),
    batch = state.drills.filter((d) => d.batch_key === active?.batch_key),
    index = batch.findIndex((d) => d.id === id),
    queue = [...batch.slice(index + 1), ...batch.slice(0, index)].filter(
      (d) => d.passed == null,
    ),
    p = state.progress,
    report = state.bossAssessment?.report;
  const canUseAI = state.canUseAI !== false;
  let answer = active?.answer ?? "";
  if (rawAnswer) {
    try {
      const draft = JSON.parse(rawAnswer);
      if (typeof draft === "string") answer = draft;
    } catch {
      // A malformed local draft must not hide the server's saved answer.
    }
  }
  function load(d?: Drill) {
    if (id && id === d?.id) return;
    pick(d?.id || "");
    if (d) writeTabDraft(selectedKey, d.id);
    show("");
    setGrading(false);
  }
  async function run(action: string, signal?: AbortSignal) {
    wait(true);
    setGrading(action === "submit");
    show("");
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          chunk,
          sprint,
          action,
          model: model || undefined,
          ...(action === "submit"
            ? { id, answer }
            : action === "boss"
              ? { code, terminalOutput: redactBossOutput(terminalOutput) }
              : action === "explain"
                ? { explanation }
                : {}),
        }),
      });
      const r = await res.json();
      if (signal?.aborted) return;
      if (r.calls?.length) record(action, r.calls);
      if (!res.ok) {
        show(r.error);
        return;
      }
      set(r);
      const { locked, qualifiedBosses } = r as SavedProgress;
      if (Array.isArray(locked) && Array.isArray(qualifiedBosses)) {
        // Both achievements are additive. A slow earlier request must not undo them.
        setSaved((previous) => ({
          locked: [...new Set([...(previous?.locked ?? []), ...locked])],
          qualifiedBosses: [
            ...new Set([
              ...(previous?.qualifiedBosses ?? []),
              ...qualifiedBosses,
            ]),
          ],
        }));
      }
      if (action === "state" || action === "generate_batch") {
        const drills: Drill[] = r.drills;
        const selected = action === "state" ? readTabDraft(selectedKey) : "";
        load(
          drills.find((d) => {
            if (d.id !== selected) return false;
            const draft = readTabDraft(
              draftKey("user:" + userId, "practice-answer", scope, chunk, d.id),
            );
            // Resume a queued or resubmission draft, otherwise continue the batch.
            return (
              d.passed == null ||
              (!!draft && draft !== JSON.stringify(d.answer ?? ""))
            );
          }) ??
            drills.find((d) => d.passed == null) ??
            drills[0],
        );
      }
      if (action === "explain" && r.advice)
        show((r.passed ? "Passed · " : "Retry · ") + r.advice);
      if (action === "state" && !boss && r.canUseAI !== false) {
        const m = await fetch("/api/practice", {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "models" }),
        });
        if (m.ok) setModels((await m.json()).models);
      }
    } catch {
      if (!signal?.aborted)
        show("Request interrupted. Reload to check saved work.");
    } finally {
      if (!signal?.aborted) wait(false);
    }
  }
  useEffect(() => {
    const ctrl = new AbortController();
    run("state", ctrl.signal);
    return () => ctrl.abort();
  }, [chunk]);
  if (!canUseAI)
    return (
      <>
        <p>
          {boss
            ? "Use the checklist above to review your work. Hosted AI boss grading is only available to the studio owner."
            : "Your progress is private to your account. Use the syntax checks above or run Python in DSA practice problems. Hosted AI grading is only available to the studio owner."}
        </p>
        {p?.locked_in && <p>✓ Locked in · Saved to your account</p>}
        {!boss && (
          <button
            className="link"
            onClick={() => run("lock_in")}
            disabled={busy || p?.locked_in}
          >
            Lock In Concept
          </button>
        )}
        <output aria-live="polite">{busy ? "Working…" : message}</output>
      </>
    );
  return (
    <>
      {view}
      <fieldset disabled={busy}>
        {boss ? (
          <>
            <p>
              Never paste .env, real passwords, or unredacted connection
              strings. We mask common credentials in terminal output before
              review; check both fields yourself. The reviewer reads, but does
              not run, your submission.
            </p>
            <label>
              Your IDE Code
              <textarea
                rows={10}
                disabled={!codeReady}
                value={code}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <label>
              Terminal / Test Output
              <textarea
                rows={6}
                disabled={!outputReady}
                value={terminalOutput}
                onChange={(e) => output(e.target.value)}
              />
            </label>
            <button
              disabled={!code.trim() || !terminalOutput.trim()}
              onClick={() => run("boss")}
            >
              Verify Boss Ticket
            </button>
            {report && (
              <>
                <h2>{report.qualified ? "Qualified" : "Needs work"}</h2>
                <p>{report.summary}</p>
                {report.criteria.map((c) => (
                  <p key={c.criterion}>
                    <strong>
                      {c.passed ? "Pass" : "Fail"} · {c.criterion}
                    </strong>{" "}
                    {c.note}
                  </p>
                ))}
              </>
            )}
          </>
        ) : (
          <>
            <p>
              {p?.locked_in ? "✓ Locked in" : "In practice"} ·{" "}
              {p?.reps_completed ?? 0} reps · {p?.mistakes_count ?? 0} misses
              {p?.next_review_at &&
                " · Review " + new Date(p.next_review_at).toLocaleString()}
            </p>
            {state.deficiencies.map((d) => (
              <p key={d.mistake_type}>
                {d.mistake_type} · {d.advice}
              </p>
            ))}
            {models.length > 0 && (
              <select
                aria-label="Practice model"
                title="Estimated USD for 2,000 input and 500 output tokens"
                value={model}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">Default fast model</option>
                {groupGraders(models).map(group => (
                  <optgroup key={group.provider} label={group.provider}>
                    {group.models.map(m => (
                      <option key={m.id} value={m.id}>{m.label} · {m.estimate===null ? "Price unavailable" : "~$"+Number(m.estimate.toFixed(6))}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
            <button onClick={() => run("generate_batch")}>
              Generate Batch (5)
            </button>{" "}
            <button
              className="link"
              disabled={!queue.length}
              onClick={() => load(queue[0])}
            >
              Next Queued Drill →
            </button>
            {active && (
              <>
                <div
                  className="batch-row"
                  role="group"
                  aria-label="Batch drills"
                >
                  {batch.map((d, i) => (
                    <button
                      type="button"
                      key={d.id}
                      aria-label={
                        "Open drill " +
                        (i + 1) +
                        (d.passed == null
                          ? ""
                          : d.passed
                            ? ", passed"
                            : ", retry")
                      }
                      aria-pressed={d.id === id}
                      onClick={() => load(d)}
                    >
                      {i + 1}
                      {d.passed == null ? "" : d.passed ? " ✓" : " ↻"}
                    </button>
                  ))}
                </div>
                <div className="batch-count" aria-live="polite">
                  Drill {index + 1} of {batch.length} ·{" "}
                  {active.curated ? "Lesson practice" : "Saved practice"}
                  {batch.length === 1
                    ? " · Only one saved here. Generate a new batch for five drills."
                    : batch.every((d) => d.passed != null)
                      ? " · Batch attempted"
                      : null}
                </div>
                <p className="ticket">{active.prompt}</p>
                <textarea
                  aria-label="Snowball answer"
                  disabled={!answerReady}
                  value={answer}
                  onChange={(e) => {
                    saveAnswer(JSON.stringify(e.target.value));
                    if (grading) {
                      setGrading(false);
                      show("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      !busy &&
                      answer.trim() &&
                      e.key === "Enter" &&
                      (e.ctrlKey || e.metaKey)
                    ) {
                      e.preventDefault();
                      run("submit");
                    }
                  }}
                />
                <button disabled={!answer.trim()} onClick={() => run("submit")}>
                  Submit for AI grading
                </button>
                {grading && (busy || message) ? (
                  <p role={busy ? "status" : "alert"}>
                    {busy ? "Grading your answer…" : message}
                  </p>
                ) : (
                  active.feedback &&
                  active.answer === answer && (
                    <output
                      aria-live="polite"
                      style={{ display: "block", marginTop: 8 }}
                    >
                      <strong>{active.passed ? "Passed" : "Retry"}</strong>
                      {active.feedback.graded_by &&
                        " · Graded by " + active.feedback.graded_by}
                      <p>{active.feedback.advice}</p>
                    </output>
                  )
                )}
              </>
            )}
            <button
              className="link"
              onClick={() => run("lock_in")}
              disabled={p?.locked_in}
            >
              Lock In Concept
            </button>
            <details>
              <summary>Saved drills ({state.drills.length})</summary>
              {state.drills.map((d) => (
                <button className="link" key={d.id} onClick={() => load(d)}>
                  {d.passed == null ? "Queued" : d.passed ? "Passed" : "Retry"}{" "}
                  · {d.prompt}
                </button>
              ))}
            </details>
            <label>
              Explain It Out Loud
              <textarea
                disabled={!explanationReady}
                value={explanation}
                onChange={(e) => explain(e.target.value)}
                maxLength={2000}
                placeholder="Explain the behavior and production risk in one or two sentences."
              />
            </label>
            <button
              disabled={!explanation.trim()}
              onClick={() => run("explain")}
            >
              Check explanation
            </button>
          </>
        )}
      </fieldset>
      {!grading && (
        <output aria-live="polite">{busy ? "Working…" : message}</output>
      )}
    </>
  );
}
