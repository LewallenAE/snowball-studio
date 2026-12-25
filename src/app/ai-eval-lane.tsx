import { aiEvalReps } from "../content/ai-eval-lane";

// Primary work sample first. Packaging and the CPU trainer are still accessible
// through the original six units, with their existing progress IDs.
const featured: Record<number, number[]> = {
  0: [0],
  1: [0, 1],
  2: [2],
  3: [2],
  4: [3],
  5: [],
};

export function AiEvalLane({ unit }: { unit: number }) {
  const focus = featured[unit] ?? [];
  return (
    <section aria-label="RL Environment and Eval Engineering core lane">
      <h2>Core lane · RL Environment &amp; Eval Engineering</h2>
      <p>
        Build a task, make its grader fair, diagnose the failures, and rerun with
        one thing changed. Finish these four reps before treating post-training
        as the next step.
      </p>
      <p>
        <a href="/caisson/eval-drills.md">Open the step-by-step eval drills</a>
        {" · "}
        <a href="/caisson/starter.zip" download>Download the Caisson workbook</a>
        {" · "}
        <a href="/caisson/candidate.zip" download>Download the blind agent task</a>
      </p>
      {unit === 5 ? (
        <p><strong>Post-training extension:</strong> this unit follows the core lane.
          The local trainer is a small CPU policy, not a required LLM training project.
        </p>
      ) : null}
      {aiEvalReps.map((rep, index) => (
        <details key={rep.title} open={focus.includes(index)}>
          <summary>{rep.title}</summary>
          <p><strong>Before this:</strong> {rep.prerequisite}</p>
          <p><strong>Worked example:</strong> {rep.worked}</p>
          <p><strong>Now do the rep:</strong> {rep.drill}</p>
          <p><strong>File:</strong> <code>{rep.file}</code></p>
          <p><strong>Verify:</strong> run from the extracted Caisson folder.</p>
          <pre>{rep.command}</pre>
          <p><strong>Pass when:</strong> {rep.pass}</p>
        </details>
      ))}
    </section>
  );
}
