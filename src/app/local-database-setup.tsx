import {
  bashLoadLocalEnv,
  localDatabaseUrl,
  powerShellLocalEnv,
  testDatabases,
  type DatabaseSetup,
} from "../content/local-database";

export function LocalDatabaseSetup({ mode }: { mode: DatabaseSetup }) {
  const test = mode === "local" ? undefined : testDatabases[mode];
  const exportTest = test
    ? `export ${test.key}='${localDatabaseUrl(test.database)}'`
    : "";
  const db = test ? '"$' + test.key + '"' : "";
  return (
    <section
      className="my-3 text-sm [overflow-wrap:anywhere]"
      data-local-database-setup={mode}
    >
      <h2>Local database setup</h2>
      <p>
        First save <code>.env.example</code> and <code>.gitignore</code> from{" "}
        <strong>Wait for readiness</strong> in the repo root. Before the
        commands below, run this from the repo root in Bash or Git Bash:
      </p>
      <pre>
        <code>{bashLoadLocalEnv}</code>
      </pre>
      <p>
        Load only your own <code>.env</code>. Compose maps{" "}
        <code>DB_PASSWORD</code> to the container’s{" "}
        <code>POSTGRES_PASSWORD</code>; Go and <code>psql</code> read the
        exported <code>DATABASE_URL</code>. Repeat the load in a new terminal.
        Use the sample password only for disposable loopback development.
      </p>
      <details>
        <summary>PowerShell or custom passwords</summary>
        <p>
          If you change the local password, update both values in{" "}
          <code>.env</code>; percent-encode URL-reserved characters in the URL.
          Editing <code>.env</code> does not rotate the password on an existing
          Postgres volume.
        </p>
        <p>
          Use your local values in these assignments. In any psql command below,
          write <code>$env:DATABASE_URL</code> instead of{" "}
          <code>$DATABASE_URL</code>.
        </p>
        <pre>
          <code>{powerShellLocalEnv}</code>
        </pre>
        {test && (
          <p>
            For this test, also assign{" "}
            <code>{`$env:${test.key} = '${localDatabaseUrl(test.database)}'`}</code>{" "}
            after creating the dedicated database. Use{" "}
            <code>{`$env:${test.key}`}</code> in its psql commands.
          </p>
        )}
      </details>
      {test && (
        <>
          <p>
            Create a fresh, disposable test database on your local Postgres
            before running this test. Do not reuse an app or production
            database.
          </p>
          <pre>
            <code>{`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'CREATE DATABASE ${test.database}'\n${exportTest}`}</code>
          </pre>
          {mode === "lease" ? (
            <p>
              Apply the lease lab fixture and migration to <code>{db}</code>,
              not the main app database.
            </p>
          ) : mode === "ci" ? (
            <p>
              Apply your test schema to that database. GitHub Actions injects
              its own disposable service password and test URL; do not upload
              your local <code>.env</code>.
            </p>
          ) : (
            <p>
              Apply the sprint migrations taught so far, in order, with the
              lesson’s <code>psql -f</code> command pointed at <code>{db}</code>
              . Keep <code>DATABASE_URL</code> pointed at your local app
              database.
            </p>
          )}
        </>
      )}
      <p>
        Commit <code>.env.example</code> and <code>.gitignore</code>, never{" "}
        <code>.env</code>. Redact passwords and connection strings before
        sharing terminal output.
      </p>
    </section>
  );
}
