"use client";

import { useEffect, useState } from "react";
import {
  ANSWER_FIRST_MIN_CHARS,
  CAPSTONE_MOCK_SECONDS,
  STAFF_ROLES,
  type InterviewDefenseQuestion,
  type RlE2ELesson,
  type RlE2EProgress,
} from "../lib/rl-e2e-types";
import {
  countPracticedInterviews,
  pickCapstoneMockQuestions,
} from "../lib/rl-e2e-runner";
import styles from "./rl-e2e.module.css";

interface Props {
  lessons: readonly RlE2ELesson[];
  progress: RlE2EProgress;
  onSaveDraft: (lessonId: string, questionId: string, text: string) => void;
  onTogglePracticed: (lessonId: string, questionId: string) => void;
  onExit: () => void;
}

export function RlE2EMock({
  lessons,
  progress,
  onSaveDraft,
  onTogglePracticed,
  onExit,
}: Props) {
  const [questions, setQuestions] = useState<InterviewDefenseQuestion[]>(() =>
    pickCapstoneMockQuestions(lessons, progress),
  );
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(CAPSTONE_MOCK_SECONDS);
  const [running, setRunning] = useState(true);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!running || finished) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, finished]);

  const readiness = countPracticedInterviews(lessons, progress);
  const current = questions[index];
  const currentLesson = lessons.find((l) => l.number === current.lessonNumber)!;
  const currentLp = progress.lessons[currentLesson.id];
  const draft = currentLp?.interviewDrafts[current.id] ?? "";
  const isPracticed = currentLp?.practicedIds.includes(current.id) ?? false;
  const answerReady = draft.trim().length >= ANSWER_FIRST_MIN_CHARS;
  const rubricOpen = !!revealed[current.id] && answerReady;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const elapsedSec = CAPSTONE_MOCK_SECONDS - secondsLeft;
  const elapsedMm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const elapsedSs = String(elapsedSec % 60).padStart(2, "0");

  function restartMock() {
    setQuestions(pickCapstoneMockQuestions(lessons, progress));
    setIndex(0);
    setRevealed({});
    setSecondsLeft(CAPSTONE_MOCK_SECONDS);
    setRunning(true);
    setFinished(false);
  }

  return (
    <section className={styles.card} aria-label="Capstone Mock Interview Mode">
      <div className={styles.headerTop}>
        <div>
          <small>CAPSTONE MOCK MODE · TIMED 10-QUESTION STAFF INTERVIEW</small>
          <h2 style={{ margin: "4px 0" }}>End-to-End Staff Architecture Mock</h2>
        </div>
        <div className="dsbar" style={{ margin: 0 }}>
          <span className={styles.timerReadout} aria-label="Mock timer">
            {mm}:{ss}
          </span>
          {!finished && (
            <button type="button" onClick={() => setRunning((r) => !r)}>
              {running ? "Pause" : "Resume"}
            </button>
          )}
          <button type="button" onClick={restartMock}>
            Draw New 10
          </button>
          <button type="button" onClick={onExit}>
            ← Back to Track
          </button>
        </div>
      </div>

      <div className={styles.metricsRow}>
        <span className={`${styles.badge} ${styles.badgePass}`}>
          Interview Readiness: {readiness.practiced} / {readiness.total}
        </span>
        <span className={styles.badge}>
          Mock Progress: {finished ? 10 : index + 1} / {questions.length}
        </span>
      </div>

      {finished ? (
        <div className={styles.pane} style={{ marginTop: 14 }}>
          <h3>Mock Interview Complete · Elapsed {elapsedMm}:{elapsedSs}</h3>
          <p>
            Overall Staff Interview Readiness:{" "}
            <strong className="pass">
              {readiness.practiced} / {readiness.total}
            </strong>{" "}
            practiced across all 10 lessons.
          </p>
          <div className={styles.metricsRow}>
            {STAFF_ROLES.map((role) => {
              const roleQs = questions.filter((q) => q.role === role);
              const doneCount = roleQs.filter((q) => {
                const l = lessons.find((x) => x.number === q.lessonNumber)!;
                return progress.lessons[l.id]?.practicedIds.includes(q.id);
              }).length;
              return (
                <span key={role} className={styles.badge}>
                  {role}: {doneCount}/{roleQs.length}
                </span>
              );
            })}
          </div>
          <ol style={{ marginTop: 14, paddingLeft: 20 }}>
            {questions.map((q) => {
              const l = lessons.find((x) => x.number === q.lessonNumber)!;
              const done = progress.lessons[l.id]?.practicedIds.includes(q.id);
              return (
                <li key={q.id} style={{ margin: "6px 0" }}>
                  <span className={done ? "pass" : "miss"}>
                    {done ? "✓ " : "○ "}
                  </span>
                  <strong>
                    L{q.lessonNumber} · {q.role}:
                  </strong>{" "}
                  {q.question}
                </li>
              );
            })}
          </ol>
          <div className="dsbar">
            <button type="button" className="solid" onClick={restartMock}>
              Run Another 10-Question Mock
            </button>
            <button type="button" onClick={onExit}>
              Return to Track
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.interviewCard} style={{ marginTop: 14 }}>
          <div className="dsbar" style={{ marginTop: 0 }}>
            <span className={styles.badge}>
              Question {index + 1} of {questions.length}
            </span>
            <span className={`${styles.badge} ${styles.badgeWarn}`}>
              Lesson {current.lessonNumber} · {currentLesson.shortTitle}
            </span>
            <span className={`${styles.badge} ${styles.badgePass}`}>
              {current.role}
            </span>
          </div>

          <h3 style={{ margin: "10px 0" }}>{current.question}</h3>

          <label>
            <strong>Your answer first</strong>{" "}
            <small>
              (Write at least {ANSWER_FIRST_MIN_CHARS} chars before revealing
              the rubric)
            </small>
            <textarea
              aria-label={`Mock answer for question ${index + 1}`}
              value={draft}
              rows={4}
              placeholder="State your architecture decision, failure mode prevented, and verification signal..."
              onChange={(e) =>
                onSaveDraft(currentLesson.id, current.id, e.target.value)
              }
            />
          </label>

          <div className="dsbar">
            <button
              type="button"
              disabled={!answerReady}
              aria-pressed={rubricOpen}
              onClick={() =>
                setRevealed((r) => ({ ...r, [current.id]: !r[current.id] }))
              }
            >
              {rubricOpen
                ? "Hide Strong Answer Rubric"
                : answerReady
                  ? "Reveal Strong Answer Rubric"
                  : `Write ${ANSWER_FIRST_MIN_CHARS - draft.trim().length} more chars to unlock rubric`}
            </button>

            <button
              type="button"
              disabled={!answerReady}
              aria-pressed={isPracticed}
              onClick={() => onTogglePracticed(currentLesson.id, current.id)}
            >
              {isPracticed ? "✓ Practiced (Undo)" : "Mark Practiced"}
            </button>

            {index > 0 && (
              <button type="button" onClick={() => setIndex((i) => i - 1)}>
                ← Prev
              </button>
            )}
            {index + 1 < questions.length ? (
              <button
                type="button"
                className="solid"
                onClick={() => setIndex((i) => i + 1)}
              >
                Next Question →
              </button>
            ) : (
              <button
                type="button"
                className="solid"
                onClick={() => setFinished(true)}
              >
                Finish Mock &amp; View Summary
              </button>
            )}
          </div>

          {rubricOpen && (
            <div className={styles.pane} style={{ marginTop: 10 }}>
              <h4>Strong Answer Rubric ({current.role})</h4>
              <ul className={styles.rubricList}>
                {current.rubricBullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
