"use client";
import Link from "next/link";
import {DsaBoss} from "./dsa-boss";
import {PathLesson,PathMenu} from "./path-lesson";
import { RlE2ETrack } from "./rl-e2e-track";
import { RL_E2E_TRACK_HASH, RL_E2E_TRACK_TITLE } from "../content/rl-e2e";
import { RL_E2E_HASH_RE } from "../lib/rl-e2e-types";
import {topics,paths} from "../content/engineering-paths";
import Practice from "./practice";
import { caissonHash } from "../lib/caisson-types";
import { CaissonQualifications } from "./caisson-qualifications";
import { RlInterviewGuide } from "./rl-interview-guide";
import { guideHash } from "../content/rl-interview";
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
import { DsaLesson } from "./dsa-lesson";
import { concepts } from "./dsa-data";
import { PythonPractice, usePracticeProblem } from "./python-practice";
import { learningLevels } from "../lib/levels";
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
const courses = baseModules.filter(t => t.id !== 5);
const modules = courses.map(withInterviewDefense);
const caissonIndex = modules.length;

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
  return (
    <DraftScope.Provider value={draftScope}>
      <Workspace draftScope={draftScope} />
    </DraftScope.Provider>
  );
}

function Workspace({ draftScope }: { draftScope: string | null }) {
  const [topic,setTopic]=useState("");
  const [rlE2E, setRlE2E] = useState(false);
  const [rlE2EInitialLesson, setRlE2EInitialLesson] = useState<number | undefined>(undefined);
  const path=paths.find(p=>p.ids.includes(topic));
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [m, setModule] = useState(0),
    [u, setUnit] = useState(0),
    [step, setStep] = useState(0),
    [saved, setSaved] = useState<SavedProgress | null>(null),
    [pythonLane, setPythonLane] = useState<"concept" | "manipulation" | "practice">("concept");
  useEffect(() => {
    function chooseCaissonFromHash() {
      const hash = window.location.hash;
      const raw=hash.slice(7);
      const id=({"16":"08","25":"08","31":"29","32":"29"} as Record<string,string>)[raw] ?? raw;
      const rlE2EMatch = RL_E2E_HASH_RE.exec(hash);
      if (rlE2EMatch) {
        setTopic("");
        setRlE2E(true);
        setRlE2EInitialLesson(rlE2EMatch[1] ? Number(rlE2EMatch[1]) : undefined);
        setModule(0);setUnit(0);setStep(0);
        return;
      }
      setRlE2E(false);
      if(hash.startsWith("#skill-") && Object.hasOwn(topics,id)) {
        setTopic(id);setModule(0);setUnit(0);setStep(0);return;
      }
      setTopic("");
      if (!caissonHash.test(hash) && !guideHash.test(hash) && hash !== microLoopHash && hash !== trainingHash) return;
      const index = caissonIndex;
      if (index >= 0) {
        if (hash === microLoopHash) window.history.replaceState(window.history.state, "", trainingHash);
        setLane(hash === trainingHash || hash === microLoopHash ? "Training" : guideHash.test(hash) ? "Interview Prep" : "Curriculum");
        setOutlineOpen(true);
        setModule(index);
        setUnit(0);
        setStep(0);
      }
    }
    chooseCaissonFromHash();
    window.addEventListener("hashchange", chooseCaissonFromHash);
    return () => window.removeEventListener("hashchange", chooseCaissonFromHash);
  }, []);
  const [lane, setLane] = useState<"Training" | "Interview Prep" | "Curriculum">("Training");
  const [sidebar, setSidebar] = useState<HTMLDivElement | null>(null);
  const locked = saved?.locked ?? [];
  const completeBosses = new Set(saved?.qualifiedBosses ?? []);
  const [menu, setMenu] = useState(false);
  const caisson = m === caissonIndex;
  const track = modules[caisson ? 0 : m],
    unit = track.units[u],
    active = unit.chunks[step],
    boss = !active;
  const qualification = caisson && lane === "Curriculum";
  const legacy = !caisson && !topic && !rlE2E;
  const bars = learningLevels(courses, saved ?? { locked: [], qualifiedBosses: [] }).bars;
  const lastLessonId = unit.chunks.at(-1)?.id ?? "";
  const python = track.id === 4;
  // Unit titles are also stored as progress keys. Simplify only their display.
  const unitLabel = (title: string) => python ? title.replace(/^Interview · /, "") : title;
  const reading = python && pythonLane === "concept" && !!active;
  const nextChunk = unit.chunks[step+1];
  const practicing = python && pythonLane === "practice" && !!active;
  const choice = usePracticeProblem(practicing ? active.id : "");
  const defense = active && unit.interviewDefense?.[active.id];
  function chooseRlE2E() {
    window.history.replaceState(window.history.state, "", RL_E2E_TRACK_HASH);
    setTopic("");
    setRlE2E(true);
    setRlE2EInitialLesson(undefined);
    setModule(0);setUnit(0);setStep(0);setMenu(false);window.scrollTo(0,0);
  }
  function chooseTopic(id:string) {
    window.history.replaceState(window.history.state,"","#skill-"+id);
    setRlE2E(false);
    setTopic(id);setModule(0);setUnit(0);setStep(0);setMenu(false);window.scrollTo(0,0);
  }
  function pathMenu(group:string) {
    return <PathMenu group={group} current={topic} choose={chooseTopic}/>;
  }
  function go(i: number, j = 0, k = 0) {
    setTopic("");
    setRlE2E(false);
    if (
      i !== caissonIndex &&
      (window.location.hash.startsWith("#skill-") || RL_E2E_HASH_RE.test(window.location.hash) || caissonHash.test(window.location.hash) || guideHash.test(window.location.hash) || window.location.hash === microLoopHash || window.location.hash === trainingHash)
    ) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
    setMenu(false);
    setOutlineOpen(true);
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
  function group(title: string, current: boolean, children: React.ReactNode) {
    return (
      <details className="track-group" open={current}>
        <summary>
          {title}
          <i className="course-chevron" aria-hidden="true" />
        </summary>
        <div className="track-children">{children}</div>
      </details>
    );
  }
  function planned(title: string) {
    return <div className="track-planned">{title}<span>Planned</span></div>;
  }
  function selectLane(name: typeof lane) {
    if (caisson && lane === name) {
      if (name === "Curriculum") setOutlineOpen(open => !open);
      else setMenu(false);
      return;
    }
    setLane(name);
    window.history.replaceState(window.history.state, "",
      name === "Training" ? trainingHash : name === "Interview Prep" ? "#rl-interview-0" : "#caisson");
    go(caissonIndex);
  }
  function courseRow(id: number) {
    const i = modules.findIndex(item => item.id === id);
    if (i < 0) return null;
    const selected = !topic && i === m;
    const course = modules[i];
    const bar = bars[i];
    return (
      <div key={course.id} className="course-row">
        <button className="course-select" aria-pressed={selected}
          aria-expanded={selected && outlineOpen}
          aria-controls={selected ? "outline-" + course.id : undefined}
          onClick={() => {
            if (selected) setOutlineOpen(open => !open);
            else if (id === 4) {
              setPythonLane("concept");
              const j = course.units.findIndex(v=>v.chunks.some(c=>c.id==="pyParens"));
              go(i,j,course.units[j].chunks.findIndex(c=>c.id==="pyParens"));
            } else go(i);
          }}>
          <span>{course.title}</span>
          {saved && <span className="course-count">{bar.done}/{bar.total}</span>}
          <i className="course-chevron" aria-hidden="true" />
          {selected && <progress aria-label="Course completion" value={bar.done} max={bar.total || 1} />}
        </button>
        {selected && <nav id={"outline-" + course.id} hidden={!outlineOpen} key={m} aria-label="Unit steps">
          {track.units.map((v, j) => {
            const done = v.chunks.filter(c => locked.includes(c.id)).length + Number(completeBosses.has(v.title));
            const total = v.chunks.length + 1;
            return (
              <details key={v.title} open={u === j}>
                <summary>
                  <span>{unitLabel(v.title).replace(/^\d+\s*[·.:–-]\s*/, "")}</span>
                  <span className="course-count" aria-label={done + " of " + total + " complete"}>{done}/{total}</span>
                  <i className="course-chevron" aria-hidden="true" />
                </summary>
                <div className="course-lessons">
                  {v.chunks.map((c, k) =>
                    <button key={c.id} aria-pressed={u === j && step === k} onClick={() => { if (python && !practicing) setPythonLane("concept"); go(m,j,k); }}>
                      <span className="course-mark" data-done={locked.includes(c.id)} aria-hidden="true">{locked.includes(c.id) ? "✓" : ""}</span>
                      {python ? concepts[c.id].title : c.name}
                    </button>
                  )}
                  <button aria-pressed={u === j && boss} onClick={() => { if (python) setPythonLane("manipulation"); go(m,j,v.chunks.length); }}
                    aria-label={completeBosses.has(v.title) ? "Unit Boss, complete" : undefined}>
                    <span className="course-mark" data-done={completeBosses.has(v.title)} aria-hidden="true">{completeBosses.has(v.title) ? "✓" : ""}</span>
                    Unit Boss
                  </button>
                </div>
              </details>
            );
          })}
        </nav>}
      </div>
    );
  }
  return (
    <>
      <main className={qualification ? "qualification-layout" : undefined}>
        <aside className="course-sidebar">
          <button className="course-toggle" aria-expanded={menu} aria-controls="course-list" onClick={() => setMenu(!menu)}>
            {rlE2E ? RL_E2E_TRACK_TITLE : (path?.title ?? (caisson ? "Caisson" : track.title))}<i className="course-chevron" aria-hidden="true" />
          </button>
          <div id="course-list" data-expanded={menu}>
            <details open className="course-group">
              <summary>Skill Tracks<i className="course-chevron" aria-hidden="true" /></summary>
              <Link href="/rl-lab/define-task" className="course-select" style={{display:"block"}}>RL Research Lab · Define a task</Link>
              <Link href="/rl-lab/returns-desk" className="course-select" style={{display:"block"}}>RL Research Lab · Returns desk demo</Link>
              <Link href="/rl-lab" className="course-select" style={{display:"block"}}>RL Research Lab · Project 01</Link>
              {group("Project Sprints", caisson || (legacy && track.id === 0) || path?.group==="Project Sprints", <>
                {courseRow(0)}
                  {group("Caisson",caisson,<>
                  <button className="course-select" aria-pressed={caisson && lane === "Training"}
                    onClick={() => selectLane("Training")}>Caisson Training</button>
                  <button className="course-select" aria-pressed={caisson && lane === "Interview Prep"}
                    onClick={() => selectLane("Interview Prep")}>RL Interview Prep</button>
                  <Link href="/caisson/coaches" className="course-select" style={{display:"block"}}>Two-coach practice</Link>

                  <button className="course-select" aria-pressed={qualification}
                    aria-expanded={qualification && outlineOpen}
                    onClick={() => selectLane("Curriculum")}>
                    <span>Caisson Curriculum</span>
                    <i className="course-chevron" aria-hidden="true" />
                  </button>
                  {qualification && <div hidden={!outlineOpen} ref={setSidebar} onClick={e => {
                    if ((e.target as Element).closest("button")) setMenu(false);
                  }} />}
                  </>)}
                {pathMenu("Project Sprints")}
              </>)}
              {group("Front End", false, <>
                {planned("HTML")}
                {planned("CSS")}
                {planned("JavaScript / TypeScript")}
              </>)}
              {group("Back End", legacy && [1, 3, 6].includes(track.id), <>
                {group("Go", legacy && [1, 3, 6].includes(track.id), <>
                  {courseRow(1)}
                  {courseRow(3)}
                  {courseRow(6)}
                </>)}
                {planned("Python")}
                {planned("Node.js")}
              </>)}
              {group("Databases", legacy && track.id === 2, courseRow(2))}
              {courseRow(4)}
              {group("AI / ML", rlE2E || (!!topic && path?.group!=="Project Sprints"), <>
                <button className="course-select" aria-pressed={rlE2E} onClick={chooseRlE2E}>
                  <span>{RL_E2E_TRACK_TITLE}</span>
                </button>
                {group("Post-Training",path?.group==="Post-Training",pathMenu("Post-Training"))}
                {group("RL Environments & Eval Engineering", path?.group==="RL Environments & Eval Engineering", <>
                  {pathMenu("RL Environments & Eval Engineering")}

                </>)}
              </>)}
            </details>
          </div>
        </aside>
        <section>
          {rlE2E && <RlE2ETrack initialLessonNumber={rlE2EInitialLesson} />}
          {topic && <PathLesson key={topic} id={topic} choose={chooseTopic}/>}
          {legacy && <LearningProgress
            tracks={courses}
            selected={track.id}
            saved={saved}
          />}
          {python && active && (
            <div className="dsa-lanes" role="group" aria-label="DSA modes">
              <button aria-pressed={reading} onClick={() => setPythonLane("concept")}>Concepts</button>
              <button aria-pressed={pythonLane === "manipulation"} onClick={() => setPythonLane("manipulation")}>Python drills</button>
              <button aria-pressed={practicing} onClick={() => setPythonLane("practice")}>Practice problems</button>
            </div>
          )}
          {practicing && <PythonPractice key={active.id + draftScope}
            lesson={active.id} choice={choice} next={nextChunk?.id} onLesson={jump}
            advance={() => { setPythonLane("concept"); go(m,u,step+1); }} />}
          {caisson && <nav className="dsa-lanes" aria-label="Caisson workspace">
            {(["Training","Interview Prep","Curriculum"] as const).map(name =>
              <button key={name} aria-pressed={lane === name} onClick={() => { if (name !== lane) selectLane(name); }}>{name}</button>)}
            <Link href="/caisson/coaches" className="link">Two-coach practice</Link>
          </nav>}
          {caisson && lane === "Training" && <RlTraining key={draftScope ?? "loading"} sessionKey={draftScope} />}
          {caisson && lane === "Interview Prep" && <RlInterviewGuide />}
          {qualification && <CaissonQualifications sidebar={sidebar} key={draftScope ?? "loading"} />}
          {reading && <DsaLesson practice={() => setPythonLane("practice")} key={active.id} id={active.id} next={nextChunk?.id} advance={() => go(m,u,step+1)}/>}
          {python && boss && <DsaBoss key={unit.title+draftScope} title={unitLabel(unit.title)} chunk={lastLessonId} qualified={completeBosses.has(unit.title)}
            pass={()=>setSaved(s=>({locked:s?.locked??[],qualifiedBosses:[...new Set([...(s?.qualifiedBosses??[]),unit.title])]}))}/>}
          {legacy && !reading && !practicing && !(python && boss) && <div className="dsa-lesson-view">
            {python && (
              <p className="dsa-intro">
                Rebuild the Python syntax here, then{" "}
                <button className="link" onClick={() => setPythonLane("practice")}>try a practice problem →</button>
              </p>
            )}
            <small>
              {unitLabel(unit.title)} ·{" "}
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
        title={practicing ? choice.problem.title : (active?.name ?? unitLabel(unit.title))}
        target={practicing ? {
          kind: "dsa-practice", chunk: active.id, problem: choice.problem.title,
        } : {
          kind: boss ? "boss" : "lesson",
          track: track.id,
          chunk: (active ?? unit.chunks.at(-1)!).id,
        }}
      />}
    </>
  );
}
