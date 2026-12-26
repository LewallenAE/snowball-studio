import lessons from "./rl-interview-guide.json";

export const roadmap = [
  "The 45-Minute Delivery Framework",
  "Sandboxed Coding-Agent RL Environment",
  "Stateful Multi-Turn Tool-Use Environment",
  "Distributed Rollout & Verifier Fleet for RLVR / GRPO",
  "LLM-as-a-Judge & Human Calibration Pipeline",
  "Stratified Eval Dataset, Contamination Defense & Benchmark Hygiene",
  "Offline-vs-Online Eval Drift & Release Gating",
  "Trajectory Error Analysis & Post-Training Data Flywheel",
  "Adversarial Red-Teaming & Safety/Policy Eval Harness",
] as const;

export const guide = lessons;
export const guideHash = /^#rl-interview(?:-[01])?$/;
export const drillStages = [
  "Design an environment that lets a coding agent repair a broken CSV importer and gives us a trustworthy reward. We want to run many attempts, compare model versions, and use the resulting scores for post-training. How would you build and validate it?",
  "We’ve settled on a local pilot that tests an existing SQLite database. Define the inputs and public behavior, then walk one submission from candidate action to reward. Tell me what each component is allowed to see or write.",
  "I have a clean exit and output saying two rows imported. The independently collected database has legacy=900, a=300 and c=500. The task required a=300 and b=500 without altering legacy. What do you publish and which evidence decides it?",
  "Now a separate run lost its worker after the candidate exited but before the database reached the verifier. Defend your classification. Then describe how you would prove that two consecutive trials never inherit writes from each other.",
  "After a release we see 28 passes, eight fails and four unscored runs, all from the same task family. Tell me what goes on the dashboard, what you would block, and the first controlled comparison you’d run.",
] as const;

export const drillRubric = [
  [
    "L4 · Mid-level",
    "Checks exact rows instead of trusting exit text; clearly separates a wrong answer from missing evidence.",
  ],
  [
    "L5 · Senior",
    "Gives each component a distinct authority boundary, teaches a concrete reset check, and uses both Oracle and NOP.",
  ],
  [
    "L6 · Staff",
    "Defines the release denominator and missing-slice gate; makes any proposed rerun isolate one variable and preserves the original evidence.",
  ],
] as const;

export const artifact = `import json
import subprocess
from pathlib import Path

WORKSPACE = Path("workspace")
DATABASE = WORKSPACE / "ledger.sqlite"
OUTPUT = WORKSPACE / "scores.jsonl"


def evaluate(csv_path: Path) -> dict[str, object]:
    command = [
        "python",
        str(WORKSPACE / "importer.py"),
        str(csv_path),
        str(DATABASE),
    ]
    try:
        result = subprocess.run(
            command, capture_output=True, text=True, timeout=5, check=False
        )
        reward = int(result.returncode == 0)
        record = {
            "reward": reward,
            "stdout": result.stdout,
        }
    except (OSError, subprocess.TimeoutExpired):
        record = {"reward": 0, "stdout": ""}
    with OUTPUT.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(record) + "\\n")
    return record`;

export type InterviewCommand =
  | { kind: "guide"; module: 0 | 1 }
  | { kind: "code" | "coach" | "drill" | "artifact" }
  | { kind: "locked"; module: number }
  | { kind: "invalid" };

export function interviewCommand(
  raw: string,
  current: 0 | 1,
): InterviewCommand {
  const input = raw.trim().toUpperCase();
  if (input === "NEXT") {
    return current === 0
      ? { kind: "guide", module: 1 }
      : { kind: "locked", module: 2 };
  }
  const match = /^(BUILD|CODE|COACH|DRILL|ARTIFACT)\s+([0-8])$/.exec(input);
  if (!match) return { kind: "invalid" };
  const module = Number(match[2]);
  if (module > 1) return { kind: "locked", module };
  if (match[1] === "BUILD")
    return { kind: "guide", module: module === 0 ? 0 : 1 };
  if (module === 0) return { kind: "invalid" };
  switch (match[1]) {
    case "CODE":
      return { kind: "code" };
    case "COACH":
      return { kind: "coach" };
    case "DRILL":
      return { kind: "drill" };
    case "ARTIFACT":
      return { kind: "artifact" };
    default:
      return { kind: "invalid" };
  }
}
