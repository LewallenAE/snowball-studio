export type MentorTarget =
  | { kind: "lesson" | "boss"; track: number; chunk: string }
  | { kind: "dsa-practice"; chunk: string; problem: string }
  | { kind: "problem"; family: number; level: number }
  | { kind: "rl-e2e"; lessonNumber: number }
  | {
      kind: "rl-interview";
      module: 0 | 1;
      practice: "guide" | "coach" | "drill" | "artifact";
    };

export type MentorMessage = {
  role: "learner" | "mentor";
  text: string;
};

export const mentorQuestionLimit = 2000;
export const mentorAnswerLimit = 8000;
export const mentorHistoryLimit = 4;

export type MentorMode = "fast" | "deep";
