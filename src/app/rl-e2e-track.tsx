"use client";

import { useContext, useEffect, useState } from "react";
import {
  RL_E2E_TRACK_TITLE,
  rlE2EHashForLesson,
  rlE2ELessons,
} from "../content/rl-e2e";
import {
  ANSWER_FIRST_MIN_CHARS,
  defaultTrackProgress,
  sanitizeTrackProgress,
  type CodeScenario,
  type EvidenceCheckResult,
  type LessonProgress,
  type RlE2ELesson,
  type RlE2EProgress,
} from "../lib/rl-e2e-types";
import {
  allChecksPassed,
  checkRlE2EEvidence,
  countMasteredLessons,
  countPracticedInterviews,
  isLessonComplete,
  isLessonUnlocked,
  isScenarioCUnlocked,
  isStepUnlocked,
  runScenarioChecks,
} from "../lib/rl-e2e-runner";
import type { PythonResult } from "../lib/python-runner";
import { EvidenceGrader } from "./evidence-grader";
import { FloatingMentor } from "./floating-mentor";
import { DraftScope } from "./tab-drafts";
import { RlE2EMock } from "./rl-e2e-mock";
import {
  Lesson1Widget,
  Lesson2Widget,
  Lesson3Widget,
  Lesson4Widget,
  Lesson5Widget,
  type WidgetProps,
} from "./rl-e2e-widgets";
import {
  Lesson6Widget,
  Lesson7Widget,
  Lesson8Widget,
  Lesson9Widget,
  Lesson10Widget,
} from "./rl-e2e-widgets-part2";
import styles from "./rl-e2e.module.css";

function renderWidget(lessonNumber: number, props: WidgetProps) {
  switch (lessonNumber) {
    case 1:
      return <Lesson1Widget {...props} />;
    case 2:
      return <Lesson2Widget {...props} />;
    case 3:
      return <Lesson3Widget {...props} />;
    case 4:
      return <Lesson4Widget {...props} />;
    case 5:
      return <Lesson5Widget {...props} />;
    case 6:
      return <Lesson6Widget {...props} />;
    case 7:
      return <Lesson7Widget {...props} />;
    case 8:
      return <Lesson8Widget {...props} />;
    case 9:
      return <Lesson9Widget {...props} />;
    default:
      return <Lesson10Widget {...props} />;
  }
}

function CodeRunnerPanel({
  scenario,
  code,
  passed,
  onChange,
  onPassed,
  onReset,
}: {
  scenario: CodeScenario;
  code: string;
  passed: boolean;
  onChange: (next: string) => void;
  onPassed: (ok: boolean) => void;
  onReset: () => void;
}) {
  const [result, setResult] = useState<PythonResult | null>(null);
  const [showHint, setShowHint] = useState(false);

  function runTests() {
    const out = runScenarioChecks(code, scenario);
    setResult(out);
    onPassed(allChecksPassed(out, scenario.checks.length));
  }

  return (
    <div className={styles.card}>
      <div className="dsbar" style={{ marginTop: 0 }}>
        <strong>
          {scenario.title}
        </strong>
        <span className={`${styles.badge} ${passed ? styles.badgePass : ""}`}>
          {passed ? "✓ Passed" : `${scenario.label} · Pending`}
        </span>
      </div>
      <p>{scenario.prompt}</p>

      <textarea
        className="labcode"
        aria-label={`${scenario.title} Python editor`}
        spellCheck={false}
        autoCapitalize="off"
        rows={Math.max(9, code.split("\n").length + 1)}
        value={code}
        onChange={(e) => {
          setResult(null);
          onChange(e.target.value);
        }}
      />

      <div className="dsbar">
        <button
          type="button"
          onClick={() => setShowHint((h) => !h)}
          aria-pressed={showHint}
        >
          {showHint ? "Hide Hint" : "Show Hint"}
        </button>
        <button
          type="button"
          disabled={code === scenario.starterCode}
          onClick={() => {
            setResult(null);
            onReset();
          }}
        >
          Reset Starter
        </button>
        <button
          type="button"
          className="solid"
          disabled={!code.trim()}
          onClick={runTests}
        >
          Run Deterministic Checks · Offline
        </button>
      </div>

      {showHint && (
        <div className="risk" style={{ marginTop: 10 }}>
          <strong>Hint</strong>
          <p>{scenario.hint}</p>
        </div>
      )}

      <div role="status" aria-live="polite">
        {result?.error && <pre className="miss">{result.error}</pre>}
        {result?.output && <pre>{result.output}</pre>}
        {result && !result.error && (
          <b className={passed ? "pass" : "miss"}>
            {result.cases.filter((c) => c.passed).length} /{" "}
            {scenario.checks.length} checks passed
          </b>
        )}
      </div>

      <details open={!!result && !passed}>
        <summary>Unit Checks · {scenario.checks.length}</summary>
        {scenario.checks.map((c, i) => {
          const r = result?.cases[i];
          return (
            <pre
              key={i}
              className={r ? (r.passed ? "pass" : "miss") : ""}
            >
              {c}
              {r ? (r.passed ? "\n✓ Passed" : `\n✗ ${r.error ?? "Failed"}`) : ""}
            </pre>
          );
        })}
      </details>
    </div>
  );
}

export function RlE2ETrack({
  initialLessonNumber,
}: {
  initialLessonNumber?: number;
}) {
  const scope = useContext(DraftScope);
  const storageKey = scope ? `snowball.rl-e2e.v1:${scope}` : null;
  const [progress, setProgress] = useState<RlE2EProgress>(() =>
    defaultTrackProgress(rlE2ELessons),
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [storageWarn, setStorageWarn] = useState(false);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [mockMode, setMockMode] = useState(false);
  const [exampleResult, setExampleResult] = useState<PythonResult | null>(null);
  const [evidenceChecked, setEvidenceChecked] =
    useState<EvidenceCheckResult | null>(null);
  const [revealedRubrics, setRevealedRubrics] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
      const restored = sanitizeTrackProgress(raw, rlE2ELessons);
      if (
        initialLessonNumber &&
        isLessonUnlocked(initialLessonNumber, rlE2ELessons, restored)
      ) {
        restored.activeLesson = initialLessonNumber;
      } else if (!isLessonUnlocked(restored.activeLesson, rlE2ELessons, restored)) {
        restored.activeLesson = 1;
      }
      setProgress(restored);
      setStorageWarn(false);
    } catch {
      setProgress(defaultTrackProgress(rlE2ELessons));
      setStorageWarn(true);
    }
    setLoadedKey(storageKey);
  }, [storageKey, initialLessonNumber]);

  function persist(next: RlE2EProgress) {
    setProgress(next);
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageWarn(false);
    } catch {
      setStorageWarn(true);
    }
  }

  function updateLesson(
    lessonId: string,
    updater: (lp: LessonProgress) => LessonProgress,
  ) {
    const current = progress.lessons[lessonId];
    if (!current) return;
    const next: RlE2EProgress = {
      ...progress,
      lessons: {
        ...progress.lessons,
        [lessonId]: updater(current),
      },
    };
    persist(next);
  }

  if (!scope || loadedKey !== storageKey) {
    return <p>Loading End-to-End RL track progress…</p>;
  }

  const lesson: RlE2ELesson =
    rlE2ELessons.find((l) => l.number === progress.activeLesson) ??
    rlE2ELessons[0];
  const lp = progress.lessons[lesson.id];
  const lessonDone = isLessonComplete(lesson, lp);
  const masteredCount = countMasteredLessons(rlE2ELessons, progress);
  const readiness = countPracticedInterviews(rlE2ELessons, progress);
  const nextLesson = rlE2ELessons.find((l) => l.number === lesson.number + 1);
  const nextUnlocked = nextLesson
    ? isLessonUnlocked(nextLesson.number, rlE2ELessons, progress)
    : false;

  const step2Open = isStepUnlocked(2, lp);
  const step3Open = isStepUnlocked(3, lp);
  const scenarioCOpen = isScenarioCUnlocked(lp);
  const step4Open = isStepUnlocked(4, lp);

  function selectLesson(num: number) {
    if (!isLessonUnlocked(num, rlE2ELessons, progress)) return;
    setMockMode(false);
    setActiveStep(1);
    setExampleResult(null);
    setEvidenceChecked(null);
    persist({ ...progress, activeLesson: num });
    if (typeof window !== "undefined") {
      window.history.replaceState(
        window.history.state,
        "",
        rlE2EHashForLesson(num),
      );
      window.scrollTo(0, 0);
    }
  }

  function runWorkedExample() {
    const out = runScenarioChecks(lesson.workedExampleA.code, {
      checks: lesson.workedExampleA.checks,
      prelude: lesson.workedExampleA.prelude,
    });
    setExampleResult(out);
    if (allChecksPassed(out, lesson.workedExampleA.checks.length)) {
      updateLesson(lesson.id, (cur) => ({ ...cur, exampleRun: true }));
    }
  }

  function runFreeEvidenceCheck() {
    const check = checkRlE2EEvidence(lesson, lp.evidenceFields);
    setEvidenceChecked(check);
    updateLesson(lesson.id, (cur) => ({
      ...cur,
      evidenceFreePassed: check.passed,
    }));
  }

  const evidencePayload = JSON.stringify(
    lp.evidenceFields.map((s) => s.trim()),
  );

  return (
    <article className={`dslesson pathlesson subjectlab ${styles.trackRoot}`}>
      <header className={styles.headerCard}>
        <div className={styles.headerTop}>
          <div>
            <small>MASTERY-GATED 10-LESSON TRACK · PERFECT PRACTICE</small>
            <h1 className={styles.headerTitle}>{RL_E2E_TRACK_TITLE}</h1>
            <a href="/rl-workshop">Try the alternate task-first workshop →</a>
          </div>
          <button
            type="button"
            className="solid"
            aria-pressed={mockMode}
            onClick={() => setMockMode((m) => !m)}
          >
            {mockMode
              ? "Exit Capstone Mock Mode"
              : `Capstone Mock Mode (${readiness.practiced}/${readiness.total})`}
          </button>
        </div>
        <div className={styles.metricsRow}>
          <span
            className={`${styles.badge} ${masteredCount === rlE2ELessons.length ? styles.badgePass : ""}`}
          >
            Lessons Mastered: {masteredCount} / {rlE2ELessons.length}
          </span>
          <span
            className={`${styles.badge} ${readiness.practiced === readiness.total ? styles.badgePass : styles.badgeWarn}`}
          >
            Interview Readiness: {readiness.practiced} / {readiness.total}
          </span>
          <span className={styles.badge}>
            100% Offline Verification · Zero Real PHI/PII
          </span>
        </div>
        {storageWarn && (
          <small role="alert">
            Local storage is unavailable in this browser; progress stays in this
            tab only.
          </small>
        )}
      </header>

      {mockMode ? (
        <RlE2EMock
          lessons={rlE2ELessons}
          progress={progress}
          onSaveDraft={(lessonId, qId, text) =>
            updateLesson(lessonId, (cur) => ({
              ...cur,
              interviewDrafts: { ...cur.interviewDrafts, [qId]: text },
            }))
          }
          onTogglePracticed={(lessonId, qId) =>
            updateLesson(lessonId, (cur) => {
              const has = cur.practicedIds.includes(qId);
              return {
                ...cur,
                practicedIds: has
                  ? cur.practicedIds.filter((x) => x !== qId)
                  : [...cur.practicedIds, qId],
              };
            })
          }
          onExit={() => setMockMode(false)}
        />
      ) : (
        <>
          <nav
            className={styles.lessonRail}
            aria-label="10-lesson mastery sequence"
          >
            {rlE2ELessons.map((item) => {
              const unlocked = isLessonUnlocked(
                item.number,
                rlE2ELessons,
                progress,
              );
              const done = isLessonComplete(item, progress.lessons[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={item.number === lesson.number}
                  className={`${styles.railItem} ${!unlocked ? styles.railLocked : ""}`}
                  onClick={() => selectLesson(item.number)}
                  title={
                    unlocked
                      ? `Lesson ${item.number}: ${item.title}`
                      : `Complete Lesson ${item.number - 1} to unlock`
                  }
                >
                  <span className={styles.railMeta}>
                    {done ? "✓ MASTERED" : unlocked ? `LESSON ${item.number}` : `🔒 LOCKED`}
                  </span>
                  <span>{item.shortTitle}</span>
                </button>
              );
            })}
          </nav>

          <small>
            LESSON {lesson.number} OF {rlE2ELessons.length} · STRICT 4-STEP
            MASTERY LOOP
          </small>
          <h2 style={{ marginTop: 6 }}>{lesson.title}</h2>

          <div
            className={styles.stepNav}
            role="group"
            aria-label="4-step mastery loop"
          >
            <button
              type="button"
              className={styles.stepBtn}
              aria-pressed={activeStep === 1}
              onClick={() => setActiveStep(1)}
            >
              <span className={styles.railMeta}>
                {lp.widgetPassed ? "✓ STEP 1" : "STEP 1"}
              </span>
              <span>Teach &amp; Widget</span>
            </button>
            <button
              type="button"
              className={styles.stepBtn}
              disabled={!step2Open}
              aria-pressed={activeStep === 2}
              onClick={() => setActiveStep(2)}
            >
              <span className={styles.railMeta}>
                {lp.exampleRun
                  ? "✓ STEP 2"
                  : step2Open
                    ? "STEP 2"
                    : "🔒 STEP 2"}
              </span>
              <span>Worked Example A</span>
            </button>
            <button
              type="button"
              className={styles.stepBtn}
              disabled={!step3Open}
              aria-pressed={activeStep === 3}
              onClick={() => setActiveStep(3)}
            >
              <span className={styles.railMeta}>
                {lp.scenarioBPassed && lp.scenarioCPassed
                  ? "✓ STEP 3"
                  : step3Open
                    ? "STEP 3"
                    : "🔒 STEP 3"}
              </span>
              <span>Reps: B Repair → C Adapt</span>
            </button>
            <button
              type="button"
              className={styles.stepBtn}
              disabled={!step4Open}
              aria-pressed={activeStep === 4}
              onClick={() => setActiveStep(4)}
            >
              <span className={styles.railMeta}>
                {lessonDone ? "✓ STEP 4" : step4Open ? "STEP 4" : "🔒 STEP 4"}
              </span>
              <span>Cold D &amp; Interview</span>
            </button>
          </div>

          {/* =============================================================== */}
          {/* STEP 1: TEACH (CONCISE MENTAL MODEL + DIAGRAM + INTERACTIVE WIDGET) */}
          {/* =============================================================== */}
          {activeStep === 1 && (
            <section aria-label="Step 1 Teach and Interactive Widget">
              <div className={styles.diagramBox}>
                <small>{lesson.diagram.caption}</small>
                <div className={styles.diagramFlow}>
                  {lesson.diagram.nodes.map((node) => (
                    <div
                      key={node.label}
                      className={`${styles.diagramNode} ${
                        node.tone === "accent"
                          ? styles.nodeAccent
                          : node.tone === "danger"
                            ? styles.nodeDanger
                            : ""
                      }`}
                    >
                      <span className={styles.nodeLabel}>{node.label}</span>
                      {node.sublabel && (
                        <span className={styles.nodeSub}>{node.sublabel}</span>
                      )}
                    </div>
                  ))}
                </div>
                <div className={styles.guardBanner}>
                  {lesson.diagram.guardLabel}
                </div>
              </div>

              <p>{lesson.teachSummary}</p>
              <div className="risk">
                <strong>Failure Mode Prevented</strong>
                <p>{lesson.failureModePrevented}</p>
              </div>

              <h3>Interactive Audit · {lesson.widgetTitle}</h3>
              <p>{lesson.widgetGoal}</p>
              {renderWidget(lesson.number, {
                completed: lp.widgetPassed,
                onComplete: () =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    widgetPassed: true,
                  })),
              })}

              <div className="dsbar">
                <button
                  type="button"
                  className="solid"
                  disabled={!step2Open}
                  onClick={() => setActiveStep(2)}
                >
                  {step2Open
                    ? "Next · Step 2: Worked Example A →"
                    : "Complete the interactive widget above to unlock Step 2"}
                </button>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* STEP 2: WORKED EXAMPLE A (FULLY ANNOTATED)                      */}
          {/* =============================================================== */}
          {activeStep === 2 && step2Open && (
            <section aria-label="Step 2 Worked Example A">
              <h3>Worked Example A (Fully Annotated)</h3>
              <p>{lesson.workedExampleA.scenarioContext}</p>
              <pre>{lesson.workedExampleA.code}</pre>

              <h4>Line-by-Line Invariant Annotations</h4>
              <div className={styles.annotationList}>
                {lesson.workedExampleA.annotations.map((ann) => (
                  <div key={ann.code} className={styles.annotationRow}>
                    <code>{ann.code}</code>
                    <p>{ann.note}</p>
                  </div>
                ))}
              </div>

              <div className="dsbar">
                <button
                  type="button"
                  onClick={runWorkedExample}
                >
                  {lp.exampleRun
                    ? "✓ Re-run Worked Example A (Offline)"
                    : "Run Worked Example A (Offline) to Unlock Step 3"}
                </button>
                <button
                  type="button"
                  className="solid"
                  disabled={!step3Open}
                  onClick={() => setActiveStep(3)}
                >
                  {step3Open
                    ? "Next · Step 3: Scenarios B & C →"
                    : "Run Worked Example A first"}
                </button>
              </div>

              {exampleResult && (
                <div className={styles.card} role="status">
                  <strong
                    className={
                      allChecksPassed(
                        exampleResult,
                        lesson.workedExampleA.checks.length,
                      )
                        ? "pass"
                        : "miss"
                    }
                  >
                    {exampleResult.cases.filter((c) => c.passed).length} /{" "}
                    {lesson.workedExampleA.checks.length} Worked Example A
                    assertions passed
                  </strong>
                  {exampleResult.cases.map((c, i) => (
                    <pre key={i} className={c.passed ? "pass" : "miss"}>
                      {c.test}
                      {c.passed ? "\n✓ Passed" : `\n✗ ${c.error ?? "Failed"}`}
                    </pre>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* =============================================================== */}
          {/* STEP 3: REPEAT ON SCENARIOS B (REPAIR) & C (ADAPT)              */}
          {/* =============================================================== */}
          {activeStep === 3 && step3Open && (
            <section aria-label="Step 3 Guided Reps B and C">
              <h3>Step 3A · Scenario B (Repair)</h3>
              <CodeRunnerPanel
                key={`${lesson.id}-B`}
                scenario={lesson.scenarioB}
                code={lp.scenarioBCode}
                passed={lp.scenarioBPassed}
                onChange={(next) =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioBCode: next,
                    scenarioBPassed: false,
                  }))
                }
                onPassed={(ok) =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioBPassed: ok,
                  }))
                }
                onReset={() =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioBCode: lesson.scenarioB.starterCode,
                    scenarioBPassed: false,
                  }))
                }
              />

              <h3>Step 3B · Scenario C (Adapt — Fresh Synthetic IDs &amp; Constraints)</h3>
              {scenarioCOpen ? (
                <CodeRunnerPanel
                  key={`${lesson.id}-C`}
                  scenario={lesson.scenarioC}
                  code={lp.scenarioCCode}
                  passed={lp.scenarioCPassed}
                  onChange={(next) =>
                    updateLesson(lesson.id, (cur) => ({
                      ...cur,
                      scenarioCCode: next,
                      scenarioCPassed: false,
                    }))
                  }
                  onPassed={(ok) =>
                    updateLesson(lesson.id, (cur) => ({
                      ...cur,
                      scenarioCPassed: ok,
                    }))
                  }
                  onReset={() =>
                    updateLesson(lesson.id, (cur) => ({
                      ...cur,
                      scenarioCCode: lesson.scenarioC.starterCode,
                      scenarioCPassed: false,
                    }))
                  }
                />
              ) : (
                <div className={styles.card}>
                  <p>
                    🔒 Pass all deterministic checks on{" "}
                    <strong>Scenario B (Repair)</strong> first to unlock{" "}
                    <strong>Scenario C (Adapt)</strong>.
                  </p>
                </div>
              )}

              <div className="dsbar">
                <button
                  type="button"
                  className="solid"
                  disabled={!step4Open}
                  onClick={() => setActiveStep(4)}
                >
                  {step4Open
                    ? "Next · Step 4: Cold Mastery & Interview Defense →"
                    : "Pass Scenarios B and C to unlock Step 4"}
                </button>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* STEP 4: OWN COLD ON SCENARIO D + EVIDENCE + 3 INTERVIEW DEFENSES */}
          {/* =============================================================== */}
          {activeStep === 4 && step4Open && (
            <section aria-label="Step 4 Cold Mastery and Staff Interview Defense">
              <h3>Step 4A · Scenario D (Cold Build / Audit)</h3>
              <CodeRunnerPanel
                key={`${lesson.id}-D`}
                scenario={lesson.scenarioD}
                code={lp.scenarioDCode}
                passed={lp.scenarioDPassed}
                onChange={(next) =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioDCode: next,
                    scenarioDPassed: false,
                  }))
                }
                onPassed={(ok) =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioDPassed: ok,
                  }))
                }
                onReset={() =>
                  updateLesson(lesson.id, (cur) => ({
                    ...cur,
                    scenarioDCode: lesson.scenarioD.starterCode,
                    scenarioDPassed: false,
                  }))
                }
              />

              <section className="workshop" aria-label="Cold Build Evidence">
                <h3>Step 4B · Build Evidence Verification</h3>
                <p>
                  Defend your architecture invariants in your own words using
                  synthetic IDs only. Run{" "}
                  <strong>Check evidence · Free</strong> offline first; optional
                  AI review routes through <code>src/lib/providers.ts</code>.
                </p>

                {lesson.scenarioD.evidenceFields.map((field, i) => {
                  const itemRes = evidenceChecked?.items[i];
                  return (
                    <div key={field.id} className="evidenceField">
                      <label>
                        <strong>
                          {i + 1}. {field.label}
                        </strong>
                        <span>{field.requirement}</span>
                        <textarea
                          aria-label={field.label}
                          value={lp.evidenceFields[i] ?? ""}
                          placeholder={field.placeholder}
                          maxLength={8000}
                          aria-invalid={itemRes ? !itemRes.passed : false}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEvidenceChecked(null);
                            updateLesson(lesson.id, (cur) => ({
                              ...cur,
                              evidenceFields: cur.evidenceFields.map((v, j) =>
                                j === i ? val : v,
                              ),
                              evidenceFreePassed: false,
                            }));
                          }}
                        />
                      </label>
                      {itemRes && (
                        <span className={itemRes.passed ? "pass" : "miss"}>
                          {itemRes.passed ? "✓ " : "✗ "}
                          {itemRes.message}
                        </span>
                      )}
                    </div>
                  );
                })}

                <div className="dsbar">
                  <button type="button" onClick={runFreeEvidenceCheck}>
                    Check evidence · Free
                  </button>
                  <span
                    role="status"
                    className={lp.evidenceFreePassed ? "pass" : ""}
                  >
                    {lp.evidenceFreePassed
                      ? "✓ Deterministic free evidence checks passed"
                      : "Run free deterministic checks before optional paid grading"}
                  </span>
                </div>

                <EvidenceGrader
                  key={`${scope}:${lesson.id}`}
                  topic={lesson.id}
                  scope={scope}
                  evidence={evidencePayload}
                  blocked={!lp.evidenceFreePassed}
                />
              </section>

              <section
                className="interviewPrep"
                aria-label="Staff Interview Defense"
              >
                <h3>
                  Step 4C · Staff Interview Defense (3 Questions ·{" "}
                  {lp.practicedIds.length} / 3 Practiced)
                </h3>
                <p>
                  <strong>Answer-First Gate:</strong> Write or speak your own
                  defense ({ANSWER_FIRST_MIN_CHARS}+ chars) before revealing the
                  Strong Answer Rubric and marking the question practiced.
                </p>

                {lesson.interviewQuestions.map((q) => {
                  const draft = lp.interviewDrafts[q.id] ?? "";
                  const practiced = lp.practicedIds.includes(q.id);
                  const unlockedRubric =
                    draft.trim().length >= ANSWER_FIRST_MIN_CHARS;
                  const open = !!revealedRubrics[q.id] && unlockedRubric;
                  return (
                    <article key={q.id} className={styles.interviewCard}>
                      <div className="dsbar" style={{ marginTop: 0 }}>
                        <span
                          className={`${styles.badge} ${practiced ? styles.badgePass : styles.badgeWarn}`}
                        >
                          {q.role}
                        </span>
                        {practiced && (
                          <span className="pass">✓ Practiced</span>
                        )}
                      </div>
                      <p style={{ fontWeight: 600, color: "#f5f8ff" }}>
                        {q.question}
                      </p>
                      <label>
                        Your take (answer first)
                        <textarea
                          aria-label={`${q.role} interview response`}
                          rows={3}
                          value={draft}
                          placeholder="Give your concrete decision, invariant, and how you verify it..."
                          onChange={(e) => {
                            const val = e.target.value;
                            updateLesson(lesson.id, (cur) => ({
                              ...cur,
                              interviewDrafts: {
                                ...cur.interviewDrafts,
                                [q.id]: val,
                              },
                            }));
                          }}
                        />
                      </label>
                      <div className="dsbar">
                        <button
                          type="button"
                          disabled={!unlockedRubric}
                          aria-pressed={open}
                          onClick={() =>
                            setRevealedRubrics((r) => ({
                              ...r,
                              [q.id]: !r[q.id],
                            }))
                          }
                        >
                          {open
                            ? "Hide Strong Answer Rubric"
                            : unlockedRubric
                              ? "Reveal Strong Answer Rubric"
                              : `Write ${ANSWER_FIRST_MIN_CHARS - draft.trim().length} more chars to reveal rubric`}
                        </button>
                        <button
                          type="button"
                          disabled={!unlockedRubric}
                          aria-pressed={practiced}
                          onClick={() =>
                            updateLesson(lesson.id, (cur) => ({
                              ...cur,
                              practicedIds: practiced
                                ? cur.practicedIds.filter((x) => x !== q.id)
                                : [...cur.practicedIds, q.id],
                            }))
                          }
                        >
                          {practiced ? "✓ Practiced (Undo)" : "Mark Practiced"}
                        </button>
                      </div>
                      {open && (
                        <div className={styles.pane} style={{ marginTop: 10 }}>
                          <h4>Strong Answer Rubric</h4>
                          <ul className={styles.rubricList}>
                            {q.rubricBullets.map((b) => (
                              <li key={b}>{b}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>

              <div className={styles.card}>
                <div className="dsbar" style={{ margin: 0 }}>
                  <div>
                    <strong>Lesson {lesson.number} Mastery Gate:</strong>{" "}
                    <span className={lp.scenarioDPassed ? "pass" : "miss"}>
                      {lp.scenarioDPassed ? "✓" : "○"} Cold D
                    </span>{" "}
                    ·{" "}
                    <span className={lp.evidenceFreePassed ? "pass" : "miss"}>
                      {lp.evidenceFreePassed ? "✓" : "○"} Free Evidence
                    </span>{" "}
                    ·{" "}
                    <span
                      className={
                        lp.practicedIds.length === 3 ? "pass" : "miss"
                      }
                    >
                      {lp.practicedIds.length === 3 ? "✓" : "○"} Interviews (
                      {lp.practicedIds.length}/3)
                    </span>
                  </div>
                  {nextLesson ? (
                    <button
                      type="button"
                      className="solid"
                      disabled={!nextUnlocked}
                      onClick={() => selectLesson(nextLesson.number)}
                    >
                      {nextUnlocked
                        ? `Unlock & Start Lesson ${nextLesson.number}: ${nextLesson.shortTitle} →`
                        : `Complete all gates to unlock Lesson ${nextLesson.number}`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="solid"
                      disabled={!lessonDone}
                      onClick={() => setMockMode(true)}
                    >
                      {lessonDone
                        ? "Launch Capstone Mock Interview →"
                        : "Complete all Lesson 10 gates to master the track"}
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <FloatingMentor
        title={`L${lesson.number} · ${lesson.shortTitle}`}
        target={{ kind: "rl-e2e", lessonNumber: lesson.number }}
      />
    </article>
  );
}
