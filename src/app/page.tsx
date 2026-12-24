"use client";
import Practice from "./practice";
import { FloatingMentor } from "./floating-mentor";
import { PythonLadder, pythonFamilies } from "./python-ladder";
import { LearningProgress } from "./learning-progress";
import type { SavedProgress } from "../lib/levels";
import { FollowUp } from "./follow-up";
import { TeamReview } from "./team-review";
import { useEffect, useState } from "react";
import { mentorLocationKey, type MentorLocation } from "./mentor-thread-store";
import { chunks, modules as baseModules } from "../content/tracks";
import { poolWalkthrough } from "../content/pool-walkthrough";
import { withInterviewDefense } from "../content/defense";
import { grade } from "../lib/leak-validator";
import type { InterviewDefenseEntry, IsolatedTemplate } from "../content/types";
const modules = baseModules.map(withInterviewDefense);
const skillGroups = [
  { title: "Golang", ids: [0, 1, 3, 6], numbered: true },
  { title: "Databases", ids: [2] },
  { title: "AI", ids: [5] },
  { title: "Interview Preparation", ids: [4] },
];

function SkillTracks({
  selected,
  onSelect,
}: {
  selected: number;
  onSelect: (index: number) => void;
}) {
  function trackButton(id: number, number?: number) {
    const index = modules.findIndex((track) => track.id === id);
    return (
      <button
        className="skill-track"
        key={id}
        aria-pressed={selected === id}
        onClick={() => onSelect(index)}
      >
        {number !== undefined && (
          <span aria-hidden="true">{String(number).padStart(2, "0")}</span>
        )}
        {id === 4 ? "Python DSA" : modules[index].title}
      </button>
    );
  }

  return (
    <div
      role="navigation"
      aria-labelledby="skill-tracks-label"
      className="skill-tracks"
    >
      {skillGroups.map(({ title, ids, numbered }) => (
        <details key={title} open={ids.includes(selected)}>
          <summary>{title}</summary>
          <div className="skill-track-items">
            {ids.map((id, i) => trackButton(id, numbered ? i + 1 : undefined))}
          </div>
        </details>
      ))}
    </div>
  );
}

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
function InterviewDefense({
  entries,
  chunk,
  sprint,
}: {
  entries: readonly InterviewDefenseEntry[];
  chunk: string;
  sprint: boolean;
}) {
  return (
    <details>
      <summary>Under the Hood / Interview Defense</summary>
      <p>Answer the follow-ups out loud before revealing the explanation.</p>
      {entries.map((entry, entryIndex) => (
        <article key={entry.construct}>
          <h3 className="font-semibold">
            <code>{entry.construct}</code>
          </h3>
          <ul>
            {entry.followUps.map(
              (question, questionIndex) =>
                question && (
                  <li key={question}>
                    <FollowUp
                      chunk={chunk}
                      sprint={sprint}
                      question={question}
                      selector={{ kind: "lesson", entryIndex, questionIndex }}
                    />
                  </li>
                ),
            )}
          </ul>
          <details>
            <summary>Reveal mechanics and model answer</summary>
            <dl className="mt-3 [&_dt]:mt-3 [&_dt]:font-semibold">
              <dt>Exact mechanics</dt>
              <dd>{entry.mechanics}</dd>
              <dt>Failure mode</dt>
              <dd>{entry.failureMode}</dd>
              <dt>Misconception trap</dt>
              <dd>{entry.misconception}</dd>
              <dt>Interview defense</dt>
              <dd>{entry.answer}</dd>
            </dl>
          </details>
        </article>
      ))}
    </details>
  );
}
export default function Review() {
  const [m, setModule] = useState(0),
    [u, setUnit] = useState(0),
    [step, setStep] = useState(0),
    [saved, setSaved] = useState<SavedProgress | null>(null),
    [pythonLane, setPythonLane] = useState<"manipulation" | "interview">(
      "manipulation",
    ),
    [pythonFamily, setPythonFamily] = useState(0),
    [pythonLevel, setPythonLevel] = useState(0);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(mentorLocationKey);
      if (!raw) return;
      sessionStorage.removeItem(mentorLocationKey);
      const location = JSON.parse(raw) as MentorLocation;
      if (
        !Number.isInteger(location.track) ||
        !Number.isInteger(location.unit) ||
        !Number.isInteger(location.step)
      )
        return;
      const index = modules.findIndex(
        (candidate) => candidate.id === location.track,
      );
      const ticket = modules[index]?.units[location.unit];
      if (!ticket || location.step < 0 || location.step > ticket.chunks.length)
        return;
      setModule(index);
      setUnit(location.unit);
      setStep(location.step);
      if (
        location.track === 4 &&
        location.lane === "interview" &&
        Number.isInteger(location.family) &&
        Number.isInteger(location.level) &&
        pythonFamilies[location.family]?.rungs[location.level]
      ) {
        setPythonLane("interview");
        setPythonFamily(location.family);
        setPythonLevel(location.level);
      }
    } catch {}
  }, []);
  const locked = saved?.locked ?? [];
  const completeBosses = new Set(saved?.qualifiedBosses ?? []);
  const track = modules[m],
    unit = track.units[u],
    active = unit.chunks[step],
    boss = !active;
  const python = track.id === 4;
  const showLadder = python && pythonLane === "interview";
  const defense = active && unit.interviewDefense?.[active.id];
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
    if (modules[i].id === 4) setPythonLane("manipulation");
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
      <main>
        <aside>
          <small id="skill-tracks-label">SKILL TRACKS</small>
          <SkillTracks selected={track.id} onSelect={go} />
          <nav key={m} aria-label="Unit steps" hidden={showLadder}>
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
                  aria-label={
                    completeBosses.has(v.title)
                      ? "Unit Boss, complete"
                      : undefined
                  }
                  onClick={() => go(m, j, v.chunks.length)}
                >
                  {completeBosses.has(v.title) && (
                    <span className="boss-complete" aria-hidden="true">
                      ✓{" "}
                    </span>
                  )}
                  Unit Boss →
                </button>
              </details>
            ))}
          </nav>
        </aside>
        <section>
          <LearningProgress
            tracks={baseModules}
            selected={track.id}
            saved={saved}
          />
          {python && (
            <div
              className="dsa-lanes"
              role="group"
              aria-label="Python and DSA lanes"
            >
              <button
                aria-pressed={!showLadder}
                onClick={() => setPythonLane("manipulation")}
              >
                Manipulation Lab
              </button>
              <button
                aria-pressed={showLadder}
                onClick={() => setPythonLane("interview")}
              >
                Interview Problem Ladder
              </button>
            </div>
          )}
          {showLadder && (
            <PythonLadder
              family={pythonFamily}
              level={pythonLevel}
              setFamily={(i) => {
                setPythonFamily(i);
                setPythonLevel(0);
              }}
              setLevel={setPythonLevel}
              onLesson={jump}
            />
          )}
          <div hidden={showLadder} className="dsa-lesson-view">
            {python && (
              <p className="dsa-intro">
                <strong>Manipulation Lab:</strong> drill Python operations and
                pattern mechanics. For worked interview problems and variations,
                choose Interview Problem Ladder.
              </p>
            )}
            <small>
              {unit.title} ·{" "}
              {boss ? "STAGE 4" : step + 1 + " / " + unit.chunks.length}
            </small>
            {boss ? (
              <>
                <h1>Unit Boss</h1>
                <div role="status">
                  {completeBosses.has(unit.title) && (
                    <strong className="boss-complete">
                      <span aria-hidden="true">✓ </span>Boss complete
                    </strong>
                  )}
                </div>
                <p>{unit.boss.incident}</p>
                <ul>
                  {unit.boss.criteria.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                {unit.boss.fileGuide && (
                  <article
                    className="boss-file-guide"
                    aria-label="Suggested files and folders"
                  >
                    <h2>Suggested files and folders</h2>
                    <p>
                      Paths are relative to your project root. Reuse equivalent
                      files if you already have them.
                    </p>
                    <dl>
                      {unit.boss.fileGuide.entries.map(
                        ({ path, action, purpose }) => (
                          <div key={path}>
                            <dt>
                              {action}: <code>{path}</code>
                            </dt>
                            <dd>{purpose}</dd>
                          </div>
                        ),
                      )}
                    </dl>
                    {unit.boss.fileGuide.note && (
                      <p>{unit.boss.fileGuide.note}</p>
                    )}
                  </article>
                )}
                {unit.boss.teamReview && (
                  <TeamReview key={unit.title} rep={unit.boss.teamReview} />
                )}
                {unit.boss.interviewFollowUp && (
                  <article>
                    <strong>Interview Follow-Up</strong>
                    <FollowUp
                      key={unit.title}
                      chunk={unit.chunks.at(-1)!.id}
                      sprint={m === 0}
                      question={unit.boss.interviewFollowUp.question}
                      selector={{ kind: "boss" }}
                    />
                    <details key={unit.title}>
                      <summary>Reveal sample answer</summary>
                      <p>{unit.boss.interviewFollowUp.answer}</p>
                    </details>
                  </article>
                )}
              </>
            ) : (
              <>
                <h1>{active.name}</h1>
                {active.requires.length > 0 && (
                  <div>
                    Prerequisites{" "}
                    {active.requires.map((id) => (
                      <button
                        className="link"
                        key={id}
                        onClick={() => jump(id)}
                      >
                        {chunks.find((c) => c.id === id)?.name}
                      </button>
                    ))}
                  </div>
                )}
                {active.id === "riPool" ? (
                  <section aria-label="Open pool walkthrough" className="my-4">
                    <p>
                      Type each new piece into the same function before opening
                      the next step.
                    </p>
                    {poolWalkthrough(active.syntax).map(
                      ({ instruction, code }, i) => (
                        <details
                          className="my-2"
                          key={i}
                          name="open-pool-walkthrough"
                          open={i === 0}
                        >
                          <summary>
                            <strong>Step {i + 1}.</strong> {instruction}
                          </summary>
                          <pre>
                            <code>{code}</code>
                          </pre>
                        </details>
                      ),
                    )}
                  </section>
                ) : (
                  <pre>{active.syntax}</pre>
                )}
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
                {defense && defense.length > 0 && (
                  <InterviewDefense
                    key={active.id}
                    entries={defense}
                    chunk={active.id}
                    sprint={m === 0}
                  />
                )}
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
              setSaved={setSaved}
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
          </div>
        </section>
      </main>
      <FloatingMentor
        location={{
          track: track.id,
          unit: u,
          step,
          lane: pythonLane,
          family: pythonFamily,
          level: pythonLevel,
        }}
        scope={
          showLadder
            ? `t4:problem:${pythonFamily}:${pythonLevel}`
            : `t${track.id}:ticket:${unit.chunks.at(-1)!.id}`
        }
        title={
          showLadder
            ? pythonFamilies[pythonFamily].rungs[pythonLevel].title
            : (active?.name ?? unit.title)
        }
        target={
          showLadder
            ? { kind: "problem", family: pythonFamily, level: pythonLevel }
            : {
                kind: boss ? "boss" : "lesson",
                track: track.id,
                chunk: (active ?? unit.chunks.at(-1)!).id,
              }
        }
      />
    </>
  );
}
