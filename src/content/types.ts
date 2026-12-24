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
  stagePaths: readonly string[];
  commitMessage: string;
  title: string;
  evidence: string;
  review: string;
  response: string;
  workedExample?: boolean;
}
export interface BossFileGuide {
  entries: readonly {
    path: string;
    action: "Add" | "Edit" | "Keep" | "Add or edit";
    purpose: string;
  }[];
  note?: string;
}
export interface BossTicket {
  incident: string;
  criteria: string[];
  teamReview?: TeamReviewRep;
  fileGuide?: BossFileGuide;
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
