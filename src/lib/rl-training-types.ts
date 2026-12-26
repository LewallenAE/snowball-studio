export type Rep = {
  prompt: string;
  answers: string[];
  feedback: string;
  kind?: "python-function";
};
export type Case = { prompt: string; rubric: string[]; feedback: string };
export type Move = {
  title: string;
  explain: string;
  demo: string;
  language: "python" | "bash" | "sql" | "json";
  imitate: Rep;
  practice: [Rep, Rep];
};
export type Step = {
  id: number;
  title: string;
  moves: Move[];
  cold: Case;
  coldRetry: Case;
  defenseRetry: [Case, Case];
  defense: [Case, Case];
};
export type Phase =
  | "explain"
  | "demonstrate"
  | "imitate"
  | "practice"
  | "cold"
  | "defense"
  | "complete";
export type TrainingState = {
  step: number;
  move: number;
  phase: Phase;
  rep: 0 | 1;
  variant: 0 | 1;
  version: number;
  coldEvidence: string | null;
  status: string;
};
export type TrainingView = {
  step: number;
  total: number;
  move: number;
  moves: number;
  phase: Phase;
  rep: 0 | 1;
  variant: 0 | 1;
  version: number;
  title: string;
  status: string;
  text: string;
  demo?: { body: string; language: Move["language"] };
  signedIn: boolean;
  canReview: boolean;
  answerKind?: "python-function";
};
export const trainingHash = "#rl-interview-training";
