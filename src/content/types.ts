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
export interface BossTicket {
  incident: string;
  criteria: string[];
}
export interface Unit {
  title: string;
  chunks: Chunk[];
  boss: BossTicket;
}
export interface Track {
  id: number;
  title: string;
  units: Unit[];
}
