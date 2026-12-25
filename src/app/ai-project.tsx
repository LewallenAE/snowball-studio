import { aiProject } from "../content/ai-project";

export function AiProject({ index, open }: { index: number; open: boolean }) {
  const project = aiProject[index];
  if (!project) return null;
  return (
    <details open={open} key={project.title} className="risk">
      <summary>Caisson Build Path · {project.title}</summary>
      <p>
        Build the same CSV-to-SQLite project through all six units. The cards below
        are focused reps, not copy-paste replacements for the full files.
      </p>
      <p>
        <a href="/caisson/starter.zip" download>Download complete local starter</a>
        {" · "}
        <a href="/caisson/build-guide.md">Open build guide</a>
      </p>
      <p>{project.build}</p>
      <p><strong>Study and build in:</strong>{" "}
        {project.files.map((file, i) => (
          <span key={file}>{i > 0 ? ", " : ""}<code>{file}</code></span>
        ))}
      </p>
      <p>
        <strong>Verify:</strong> Bash, WSL2, or macOS terminal.
        {index > 0 ? " Run from the Caisson folder you set up in Unit 01." : ""}
      </p>
      <pre>{project.commands}</pre>
      <p><strong>Expected:</strong> {project.expected}</p>
    </details>
  );
}
