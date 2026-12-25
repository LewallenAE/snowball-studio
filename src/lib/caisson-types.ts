export type PilotId = "Q01" | "Q02";
export type Stage = "demo" | "guided" | "cold" | "qualify" | "carry";
export type Verdict = "PASS" | "FAIL" | "UNSCORED";
export type CaissonMessage = { role: "learner" | "mentor"; text: string };
export type CaissonGrade = {
  passed: boolean;
  rubric_hits: string[];
  missing_evidence: string[];
  weak_spot: string | null;
};
export type CaissonView = {
  board: {
    id: string;
    title: string;
    phase: string;
    status: "available" | "coming_soon";
    unlocked: boolean;
    completed: boolean;
  }[];
  canPractice: boolean;
  session: {
    id: PilotId;
    stage: Stage;
    version: number;
    completed: boolean;
    demo?: {
      title: string;
      explanation: string;
      code: string;
      predict: string;
    }[];
    fixture?: {
      id: string;
      title: string;
      prompt: string;
      evidence: string[];
      practiceBuild?: { file: string; task: string; verify: string };
    };
    carryForward?: string;
    history: CaissonMessage[];
    weakSpots: string[];
    step: number;
    total: number;
  };
  reply?: string;
  grade?: CaissonGrade;
};
