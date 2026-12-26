"use client";
import Practice from "./practice";
import { AiProject } from "./ai-project";
import { AiEvalLane } from "./ai-eval-lane";
import { caissonHash } from "../lib/caisson-types";
import { CaissonQualifications } from "./caisson-qualifications";
import { RlInterviewGuide } from "./rl-interview-guide";
import { guideHash } from "../content/rl-interview";
import { RlMicroLoop } from "./rl-micro-loop";
import { microLoopHash } from "../content/rl-micro-loop";
import { RlTraining } from "./rl-training";
import { trainingHash } from "../lib/rl-training-types";
import { lessonPlacement } from "../content/engineering-workflow";
import { LocalDatabaseSetup } from "./local-database-setup";
import { FileTarget, WorkflowDetails } from "./engineering-workflow";
import { SprintTestSetup } from "./sprint-test-setup";
import { isSprintTestLesson } from "../content/sprint-test-setup";
import { SprintTypingPractice } from "./sprint-typing-practice";
import { FloatingMentor } from "./floating-mentor";
import { PythonLadder, pythonFamilies } from "./python-ladder";
import { LearningProgress } from "./learning-progress";
import type { SavedProgress } from "../lib/levels";
import { FollowUp } from "./follow-up";
import { TeamReview } from "./team-review";
import { useEffect, useState } from "react";
import { client } from "./login";
import { DraftScope, useTabDraft } from "./tab-drafts";
import { chunks, modules as baseModules } from "../content/tracks";
import { withInterviewDefense } from "../content/defense";
import { grade } from "../lib/leak-validator";
import type { InterviewDefenseEntry, IsolatedTemplate } from "../content/types";
const modules = baseModules.map(withInterviewDefense);

function Drill({
  rep,
  n,
  track,
  lesson,
}: {
  rep: IsolatedTemplate;
  n: number;
  track: number;
  lesson: string;
}) {
  const placement = lessonPlacement(track, lesson);
  const [answer, set, ready] = useTabDraft(
    "isolated",
    track,
    lesson,
    n,
    rep.prompt,
  );
  const [checked, markChecked] = useTabDraft(
    "isolated-check",
    track,
    lesson,
    n,
    rep.prompt,
  );
  const result =
    checked && checked === answer ? grade(answer, rep.answer) : null;
  const msg = result
    ? result.passed
      ? "Matches the reference."
      : result.hint || "Try again"
    : "";
  function check() {
    if (answer.trim()) markChecked(answer);
  }
  return (
    <article>
      <small>DRILL 0{n}</small>
      <p>{rep.prompt}</p>
      <textarea
        aria-label={"Drill " + n}
        value={answer}
        disabled={!ready}
        spellCheck={false}
        onChange={(e) => {
          set(e.target.value);
          markChecked("");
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
        {placement && <FileTarget file={placement.file} practice />}
        <pre>{rep.answer}</pre>
      </details>
    </article>
  );
}
function WorkedLesson({
  track,
  id,
  syntax,
}: {
  track: number;
  id: string;
  syntax: string;
}) {
  const placement = lessonPlacement(track, id);
  // The focused lease lesson has a schema and a local-only seed. Only DDL is
  // applied as a migration; never execute demonstration data in a deployment.
  const split =
    id === "leaseJobSchema" ? syntax.lastIndexOf("\nINSERT INTO") : -1;
  return (
    <>
      {placement?.databaseSetup && (
        <LocalDatabaseSetup mode={placement.databaseSetup} />
      )}
      {placement && <FileTarget file={placement.file} />}
      <pre>{split < 0 ? syntax : syntax.slice(0, split)}</pre>
      {split >= 0 && (
        <>
          <p>
            Optional local seed only, after inserting the fixture player. Do not
            ship this as a production migration.
          </p>
          <FileTarget file="testdata/lease_seed.sql" />
          <pre>{syntax.slice(split + 1)}</pre>
          <p>
            <code>
              {
                'psql "$LEASE_TEST_DB_URL" -v ON_ERROR_STOP=1 -f testdata/lease_seed.sql'
              }
            </code>
          </p>
        </>
      )}
      {placement && <WorkflowDetails placement={placement} />}
    </>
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
  const session = client.useSession();
  const userId = session.data?.user.id;
  const draftScope = userId
    ? "user:" + userId
    : session.isPending
      ? null
      : "guest";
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
    function chooseCaissonFromHash() {
      const hash = window.location.hash;
      if (!caissonHash.test(hash) && !guideHash.test(hash) && hash !== microLoopHash && hash !== trainingHash) return;
      const index = modules.findIndex((module) => module.id === 5);
      if (index >= 0) {
        setLane(hash === trainingHash ? "Training" : hash === microLoopHash ? "Micro-Drills" : guideHash.test(hash) ? "Interview Prep" : "Curriculum");
        setModule(index);
        setUnit(0);
        setStep(0);
      }
    }
    chooseCaissonFromHash();
    window.addEventListener("hashchange", chooseCaissonFromHash);
    return () => window.removeEventListener("hashchange", chooseCaissonFromHash);
  }, []);
  const [lane, setLane] = useState<"Training" | "Micro-Drills" | "Interview Prep" | "Curriculum" | "Local Workbook" | "Legacy Units">("Training");
  const [sidebar, setSidebar] = useState<HTMLDivElement | null>(null);
  const locked = saved?.locked ?? [];
  const completeBosses = new Set(saved?.qualifiedBosses ?? []);
  const track = modules[m],
    unit = track.units[u],
    active = unit.chunks[step],
    boss = !active;
  const caisson = track.id === 5;
  const qualification = caisson && lane === "Curriculum";
  const legacy = !caisson || lane === "Legacy Units";
  const lastLessonId = unit.chunks.at(-1)?.id ?? "";
  const python = track.id === 4;
  const showLadder = python && pythonLane === "interview";
  const defense = active && unit.interviewDefense?.[active.id];
  function go(i: number, j = 0, k = 0) {
    if (
      modules[i].id !== 5 &&
      (caissonHash.test(window.location.hash) || guideHash.test(window.location.hash) || window.location.hash === microLoopHash || window.location.hash === trainingHash)
    ) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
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
    if (modules[i].id === 5) setLane("Legacy Units");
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
    <DraftScope.Provider value={draftScope}>
      <main className={qualification ? "qualification-layout" : undefined}>
        <aside>
          <small>PROJECT SPRINT</small>
          <button aria-pressed={m === 0} onClick={() => go(0)}>
            <span>01</span>
            {modules[0].title}
          </button>
          <small>SKILL TRACKS</small>
          {modules.slice(1).map((t, index) => {
            const i = index + 1;
            return (
              <button key={t.id} aria-pressed={m === i} onClick={() => go(i)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {t.title}
              </button>
            );
          })}
          {qualification && <div ref={setSidebar} />}
          {legacy && <nav key={m} aria-label="Unit steps" hidden={showLadder}>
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
          </nav>}
        </aside>
        <section>
          {!qualification && <LearningProgress
            tracks={baseModules}
            selected={track.id}
            saved={saved}
          />}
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
          {caisson && <nav className="dsa-lanes" aria-label="Applied AI workspace">
            {(["Training","Micro-Drills","Interview Prep","Curriculum","Local Workbook","Legacy Units"] as const).map(name =>
              <button key={name} aria-pressed={lane === name} onClick={() => {
                  setLane(name);
                  if (name === "Training") window.history.replaceState(window.history.state, "", trainingHash);
                  else if (name === "Micro-Drills") window.history.replaceState(window.history.state, "", microLoopHash);
                  else if (name === "Interview Prep") window.history.replaceState(window.history.state, "", "#rl-interview-0");
                  else if (guideHash.test(window.location.hash) || window.location.hash === microLoopHash || window.location.hash === trainingHash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
                }}>{name}</button>)}
          </nav>}
          {caisson && lane === "Training" && <RlTraining key={draftScope ?? "loading"} sessionKey={draftScope} />}
          {caisson && lane === "Micro-Drills" && <RlMicroLoop />}
          {caisson && lane === "Interview Prep" && <RlInterviewGuide />}
          {qualification && <CaissonQualifications sidebar={sidebar} key={draftScope ?? "loading"} />}
          {caisson && lane === "Local Workbook" && <>
            <h1>Local Workbook</h1>
            <AiEvalLane unit={0} />
            {track.units.map((unit,index) => <AiProject key={unit.title} index={index} open={index === 0} />)}
          </>}
          {legacy && <div hidden={showLadder} className="dsa-lesson-view">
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
                {unit.boss.criterionLessons && (
                  <>
                    <h2>What counts toward passing</h2>
                    <p>
                      Use the code you built in this unit. The checks below are
                      the whole grading rubric. Git/PR practice and interview
                      questions are optional and don’t affect Boss completion.
                    </p>
                  </>
                )}
                <ul aria-label="Boss acceptance criteria">
                  {unit.boss.criteria.map((criterion, index) => (
                    <li key={criterion}>
                      {criterion}
                      {unit.boss.criterionLessons?.[index]?.length ? (
                        <div>
                          <small>Review the lesson: </small>
                          {unit.boss.criterionLessons[index].map((id) => (
                            <button
                              type="button"
                              className="link"
                              key={id}
                              onClick={() => jump(id)}
                            >
                              {unit.chunks.find((lesson) => lesson.id === id)?.name}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {track.id === 0 && isSprintTestLesson(lastLessonId) && (
                  <details open>
                    <summary>Set up and run the required database test</summary>
                    <SprintTestSetup lesson={lastLessonId} />
                  </details>
                )}
                {track.id === 0 && (
                  <details>
                    <summary>Files for this PR (optional)</summary>
                    <ul>
                      {[
                        ...new Set(
                          unit.chunks.flatMap(({ id }) => {
                            const item = lessonPlacement(track.id, id);
                            return item
                              ? [
                                  item.file,
                                  ...(item.setup ?? []).map(({ file }) => file),
                                ]
                              : [];
                          }),
                        ),
                      ]
                        .filter((file) => !file.startsWith("Terminal"))
                        .map((file) => (
                          <li key={file}>
                            <code>{file}</code>
                          </li>
                        ))}
                    </ul>
                    <p>
                      Stage these paths after verifying your changes. Stage
                      go.mod or go.sum too if your dependency commands changed
                      them. Never stage <code>.env</code>. Redact passwords and
                      database URLs from review evidence.
                    </p>
                  </details>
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
                {track.id === 0 ? (
                  <SprintTypingPractice
                    key={"sprint-recall:" + active.id}
                    id={active.id}
                    syntax={active.syntax}
                  />
                ) : (
                  <WorkedLesson
                    track={track.id}
                    id={active.id}
                    syntax={active.syntax}
                  />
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
                <h2>
                  {lessonPlacement(track.id, active.id)
                    ? "Stage 2 · Practice the pattern"
                    : "Stage 2 · Isolated Practice"}
                </h2>
                {active.reps.map((rep, i) => (
                  <Drill
                    key={active.id + i}
                    rep={rep}
                    n={i + 1}
                    track={track.id}
                    lesson={active.id}
                  />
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
          </div>}
        </section>
      </main>
      {legacy && <FloatingMentor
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
      />}
    </DraftScope.Provider>
  );
}
