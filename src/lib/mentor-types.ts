export type MentorTarget =
  | { kind: "lesson" | "boss"; track: number; chunk: string }
  | { kind: "problem"; family: number; level: number };

export type MentorMessage = {
  role: "learner" | "mentor";
  text: string;
};

export const mentorQuestionLimit = 2000;
export const mentorAnswerLimit = 8000;
export const mentorHistoryLimit = 4;

export type MentorMode = "fast" | "deep";
