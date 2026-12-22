import type { Chunk, Unit } from "../content/types";
import { interviewDefenseByLesson } from "../content/defense";

export type FollowUpSelector =
  | { kind: "boss" }
  | { kind: "lesson"; entryIndex: number; questionIndex: number };

// Resolve the question and rubric on the server, never from client-supplied reference text.
export function resolveFollowUp(chunk: Chunk, unit: Unit, selector: unknown) {
  if (!selector || typeof selector !== "object") return null;
  const key = selector as Partial<{
    kind: string;
    entryIndex: number;
    questionIndex: number;
  }>;
  if (key.kind === "boss") {
    if (unit.chunks.at(-1)?.id !== chunk.id || !unit.boss.interviewFollowUp)
      return null;
    return {
      question: unit.boss.interviewFollowUp.question,
      reference: unit.boss.interviewFollowUp.answer,
    };
  }
  if (
    key.kind !== "lesson" ||
    !Number.isSafeInteger(key.entryIndex) ||
    !Number.isSafeInteger(key.questionIndex)
  )
    return null;
  const entry = interviewDefenseByLesson[chunk.id]?.[key.entryIndex!];
  const question = entry?.followUps[key.questionIndex!];
  if (!entry || !question) return null;
  return {
    question,
    reference: JSON.stringify({
      construct: entry.construct,
      syntax: chunk.syntax,
      mechanics: entry.mechanics,
      failureMode: entry.failureMode,
      misconception: entry.misconception,
      answer: entry.answer,
    }),
  };
}
