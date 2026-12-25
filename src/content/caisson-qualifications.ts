// Server-side curriculum registry transcribed from the Snowball Studio build specification.
import source from "./caisson-bloom.json";
import { bloomLevels } from "../lib/caisson-types";

const study_order = ["stage-1", "stage-2", "stage-3", "stage-4", "stage-5"];
const subprocesses = source.flatMap((stage) => stage.subprocesses);
export const curriculum = {
  track_id: "rl-env-eval-engineering",
  design_order: [...study_order].reverse(),
  study_order,
  stages: source.map((stage) => ({
    ...stage,
    subprocesses: stage.subprocesses.map((subprocess) => ({
      ...subprocess,
      gates: subprocess.gates.map((gate, index) => ({
        ...gate,
        level: bloomLevels[index],
        forbidden_forward_concepts: subprocesses
          .slice(subprocesses.indexOf(subprocess) + 1)
          .flatMap((item) => item.concepts),
      })),
    })),
  })),
};
export const curriculumSteps = curriculum.stages.flatMap((stage) =>
  stage.subprocesses.map((subprocess) => ({ stage, subprocess })),
);
