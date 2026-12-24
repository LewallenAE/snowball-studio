import {
  bashCopyLocalEnv,
  bashExportLocalEnv,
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
      <ol className="list-decimal pl-5">
        <li>
          <strong>Create the file.</strong> In{" "}
          <strong>Wait for readiness</strong>, save <code>.env.example</code>{" "}
          and <code>.gitignore</code> in the repo root beside{" "}
          <code>compose.yaml</code>. Copy the example in WSL2 or any Bash
          terminal:
          <pre>
            <code>{bashCopyLocalEnv}</code>
          </pre>
        </li>
        <li>
          <strong>First time? No existing password is needed.</strong> For this
          disposable local database, you can leave the sample as-is. When
          Compose starts Postgres with a new volume, Postgres sets its password
          from <code>DB_PASSWORD</code>. The password in{" "}
          <code>DATABASE_URL</code> must match. If you already initialized the
          database volume, use its existing password in both places; editing{" "}
          <code>.env</code> does not change it. Do not delete a volume that
          contains anything you need.
        </li>
        <li>
          <strong>Load your .env into this terminal.</strong> Do this before
          running the commands below and again in each new terminal:
          <pre>
            <code>{bashExportLocalEnv}</code>
          </pre>
          Compose passes <code>DB_PASSWORD</code> as{" "}
          <code>POSTGRES_PASSWORD</code>. Go and <code>psql</code> read the
          exported <code>DATABASE_URL</code>.
        </li>
      </ol>
      <details>
        <summary>PowerShell or custom passwords</summary>
        <p>
          If you change the local password, update both values in{" "}
          <code>.env</code>; percent-encode URL-reserved characters in the URL.
          The sample password is for disposable loopback development only.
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
