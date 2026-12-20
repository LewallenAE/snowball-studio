export type TrackName =
  | "Go Core & Concurrency"
  | "Go Backend & PostgreSQL (idle-engine)"
  | "Python DSA Mechanics"
  | "Applied AI Research (caisson)"
  | "Go Platform & Distributed Infra";

export interface SemanticClause {
  clause: string;
  construct: string;
  consequence: string;
}
export interface Concept {
  id: string;
  concept_name: string;
  requires: string[];
  example: string;
  clauses: [SemanticClause, ...SemanticClause[]];
  failure: string;
  interview: string;
  explain: string;
  rubric: [string, string];
}
export interface Ticket {
  incident: string;
  supplied: string;
  concepts: string[];
  task: string;
  reference: string;
}
export type Queue = [Ticket, Ticket, Ticket, Ticket, Ticket];
export interface Criterion {
  check: string;
  evidence: string;
  coveredBy: string[];
}
export interface BossTicket {
  incident: string;
  files: string[];
  criteria: Criterion[];
}
export interface Unit {
  id: string;
  title: string;
  baseline: string;
  concepts: Concept[];
  queue: Queue;
  boss: BossTicket;
}
export interface Track {
  id: 1 | 2 | 3 | 4 | 5;
  title: TrackName;
  units: Unit[];
}
export type Submission =
  | { mode: "explain"; concept: string; answer: string }
  | { mode: "boss"; code: string; output: string };
