export const bloomLevels = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
] as const;
export type BloomLevel = (typeof bloomLevels)[number];
export const caissonHash = /^#caisson(?:-(s[1-5]-p[1-6]|Q0[12]))?$/;
export type CaissonMessage = { role: "learner" | "mentor"; text: string };
export type CaissonGrade = {
  passed: boolean;
  rubricHits: string[];
  missingEvidence: string[];
  weakSpot: string | null;
  attemptAction: "advance" | "retry" | "redirect" | "probe";
};
export type CaissonView = {
  board: {
    id: string;
    title: string;
    subprocesses: {
      id: string;
      title?: string;
      status: "active" | "qualified" | "locked";
    }[];
  }[];
  canPractice: boolean;
  session: {
    id: string;
    stageId: string;
    title: string;
    version: number;
    level: BloomLevel;
    phase: "learn" | "answer" | "interview" | "complete";
    reference?: string;
    fixture?: { id: string; prompt: string };
    history: CaissonMessage[];
    weakSpots: string[];
    next?: string;
    completeTrack: boolean;
  };
  reply?: string;
  grade?: CaissonGrade;
};
