import type { RlE2ELesson } from "../../lib/rl-e2e-types";
import { lessons1To5 } from "./lessons-1-5";
import { lessons6To10 } from "./lessons-6-10";

export const RL_E2E_TRACK_TITLE =
  "End-to-End RL Env, Trajectory & Post-Training Engineering";

export const RL_E2E_TRACK_HASH = "#rl-e2e";

export const rlE2ELessons: readonly RlE2ELesson[] = [
  ...lessons1To5,
  ...lessons6To10,
];

export const rlE2ELessonById: Readonly<Record<string, RlE2ELesson>> =
  Object.fromEntries(rlE2ELessons.map((lesson) => [lesson.id, lesson]));

export function rlE2ELessonByNumber(num: number): RlE2ELesson | undefined {
  return rlE2ELessons.find((lesson) => lesson.number === num);
}

export function rlE2EHashForLesson(num: number): string {
  return `#rl-e2e-${num}`;
}
