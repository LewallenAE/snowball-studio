export interface TokenBreakdown {
  token: string;
  role: string;
  why: string;
}
export interface IsolatedTemplate {
  prompt: string;
  answer: string;
}
export interface Chunk {
  pattern: { cases: string[][]; task: string; syntax: string };
  id: string;
  name: string;
  requires: string[];
  syntax: string;
  tokens: TokenBreakdown[];
  interview: string;
  failureMode: string;
  reps: IsolatedTemplate[];
  allowed: string[];
}
export interface TeamReviewRep {
  branch: string;
  title: string;
  evidence: string;
  review: string;
  response: string;
  workedExample?: boolean;
}
export interface BossTicket {
  incident: string;
  criteria: string[];
  /** Lesson IDs for each acceptance criterion, in the same order. */
  criterionLessons?: string[][];
  teamReview?: TeamReviewRep;
  interviewFollowUp?: {
    question: string;
    answer: string;
  };
}
export interface InterviewDefenseEntry {
  construct: string;
  mechanics: string;
  failureMode: string;
  misconception: string;
  answer: string;
  followUps: readonly [string, string?];
}
export interface Unit {
  title: string;
  chunks: Chunk[];
  boss: BossTicket;
  interviewDefense?: Partial<Record<string, readonly InterviewDefenseEntry[]>>;
}
export interface Track {
  id: number;
  title: string;
  units: Unit[];
}
