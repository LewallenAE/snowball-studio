import { bashExportLocalEnv } from "../content/local-database";
import {
  sprintTestSetup,
  type SprintTestLesson,
} from "../content/sprint-test-setup";

export function SprintTestSetup({ lesson }: { lesson: SprintTestLesson }) {
  const setup = sprintTestSetup(lesson);
  return (
    <section
      className="my-4 text-sm [overflow-wrap:anywhere]"
      aria-label="Run the real Postgres test"
    >
      <h2>Run the real Postgres test</h2>
      <p>
        A package-level PASS can hide a skipped test. If you see{" "}
        <code>--- SKIP: {setup.test}</code>, the test did not verify anything.
        This test reads <code>{setup.key}</code>, not <code>DATABASE_URL</code>.
      </p>
      <ol className="list-decimal pl-5">
        <li>
          In WSL2/Bash, open your Idle Engine repo root. Reuse Unit 03’s working{" "}
          <code>.env</code> and <code>compose.yaml</code>. Load the environment
          and start the local database:
          <pre>
            <code>
              {bashExportLocalEnv + "\ndocker compose up -d --wait db"}
            </code>
          </pre>
        </li>
        <li>
          In the same terminal, set the test URL. This reuses your local
          Postgres login and host port (including <code>5433</code> if that’s
          what you published), but selects a separate database,{" "}
          <code>{setup.database}</code>. It does not edit <code>.env</code>.
          <pre>
            <code>{setup.exportUrl}</code>
          </pre>
        </li>
        <li>
          First run only: create that disposable database and apply these exact
          migration files there, not to your app database. If you already
          created and fully migrated it, skip this step. If setup stopped
          partway through, apply only the missing migrations before testing.
          <pre>
            <code>{setup.prepare}</code>
          </pre>
        </li>
        <li>
          Run the named test in the same terminal:
          <pre>
            <code>{setup.run}</code>
          </pre>
          Look for <code>--- PASS: {setup.test}</code>. Paste that line and the
          command as evidence. Never paste your <code>.env</code>, a password,
          or a connection string.
          {lesson === "riJobRecovery" && (
            <p>
              This test leaves a completed job and uses a fixed player ID. For
              another run, set up a fresh disposable database and point the test
              URL at it.
            </p>
          )}
        </li>
      </ol>
    </section>
  );
}
