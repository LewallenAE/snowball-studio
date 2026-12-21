import type { Unit } from "../types";

export default {
  "dirs": [
    {
      "construct": "mkdir -p internal/store",
      "mechanics": "`-p` creates intermediate directories as needed and accepts an existing directory. The path is relative to your shell’s working directory.",
      "failureMode": "Without `-p`, the first run fails if `internal` doesn’t exist; even with it, the command fails if a required directory path is a regular file.",
      "misconception": "`mkdir` does not create a Go package by itself. Go enforces its special import boundary for `internal` only when packages are compiled.",
      "answer": "`-p` makes directory setup safe to run on both clean and already prepared checkouts. It still reports a bad path such as a file named `internal`.",
      "followUps": [
        "What would you check if this succeeds but the source cannot import the package?"
      ]
    }
  ],
  "tree": [
    {
      "construct": "internal/{db,http,store}",
      "mechanics": "Bash expands this unquoted brace expression into three arguments before `mkdir` runs. `mkdir` itself does not parse braces.",
      "failureMode": "In a shell without brace expansion, the argument can stay literal and `mkdir -p` can create one folder with braces and commas in its name.",
      "misconception": "Brace expansion is not filename globbing; those paths do not need to exist.",
      "answer": "I’m relying on Bash to produce three path arguments, then `mkdir -p` makes their parent if needed. For a portable script, I pass three explicit paths instead.",
      "followUps": [
        "What changes if you quote the whole path expression?"
      ]
    }
  ],
  "mod": [
    {
      "construct": "go mod init idle-engine",
      "mechanics": "This writes a `go.mod` in the current directory and records the module path used as the prefix for packages in that module.",
      "failureMode": "Run it in the wrong subdirectory and you create a nested module. Go tooling from the parent treats that subtree as a different module rather than including it in `go test ./...`.",
      "misconception": "This doesn’t create your Git repository or download application dependencies.",
      "answer": "I initialize the module at the root of the checkout so the Go commands have the same package boundary. The module path is the import prefix, so I use a real repository path if I intend others to import it.",
      "followUps": [
        "How would you tell which module Go picked from your current directory?"
      ]
    }
  ],
  "driver": [
    {
      "construct": "go get github.com/jackc/pgx/v5/pgxpool",
      "mechanics": "The command resolves the package’s module and selected version, then updates dependency requirements and checksums as needed. The `/v5` segment is part of the module and package import paths.",
      "failureMode": "If your code imports a different major, similarly named pgx types can be incompatible. If you rely on an unversioned upgrade, the selected version can change when you rerun the command.",
      "misconception": "`go.sum` records integrity checksums; it is not the list of versions chosen for the build.",
      "answer": "I import the v5 path consistently and commit `go.mod` with `go.sum`. Reproducibility comes from checked-in module requirements plus version selection, while the sums verify module contents.",
      "followUps": [
        "How would you request a particular pgx patch instead of taking an update implicitly?"
      ]
    }
  ],
  "compose": [
    {
      "construct": "services:",
      "mechanics": "This top-level mapping defines the named services Compose can create and manage. Each value is that service’s configuration.",
      "failureMode": "Put `image:` directly under `services:` and Compose reads it as a service name with an invalid string definition; `docker compose config` fails.",
      "misconception": "`services:` does not create one container named `services`.",
      "answer": "`services:` is the map of service definitions in a Compose project. Each child key names a service, and that service’s settings tell Compose what to run.",
      "followUps": [
        "What does `docker compose config` help you check?"
      ]
    },
    {
      "construct": "db:",
      "mechanics": "The service key is the CLI and dependency target and the default DNS name for peers on a shared Compose network.",
      "failureMode": "If you rename the service but leave the application DSN pointing at `db:5432`, that name no longer resolves on the default network. A stale `depends_on: [db]` also makes the Compose model invalid.",
      "misconception": "A service name is not a health check. Short-form `depends_on` orders startup; it does not wait for a passing readiness probe.",
      "answer": "`db` is the Compose service name. A container on the shared network connects to `db:5432`, and I can target it with `docker compose up db`. For a dependent service to wait for readiness, I add a probe and use `condition: service_healthy`.",
      "followUps": [
        "What host does a client on your laptop use?",
        "What happens if the DB becomes unavailable after startup?"
      ]
    },
    {
      "construct": "image: postgres:17",
      "mechanics": "Compose uses the official Postgres image’s major-17 tag. A later pull can resolve that tag to a newer patch/build; an exact patch tag narrows the version but remains a mutable tag. A digest fixes the referenced image content.",
      "failureMode": "After a pull, `latest` may cross a PostgreSQL major. The new server cannot simply open the old cluster. The official image also moved from `/var/lib/postgresql/data` in 17 to versioned `PGDATA` under `/var/lib/postgresql` from 18, so the old mount alone is not a migration.",
      "misconception": "`postgres:17` does not mean bit-for-bit reproducible, and `latest` does not upgrade a database volume for you.",
      "answer": "I use the major tag for a local Postgres 17 dev environment, not to lock image bytes. I use a reviewed digest when I need repeatable image contents and treat a major upgrade as a separate data migration.",
      "followUps": [
        "How would you pick up security fixes with a digest pin?",
        "How would you migrate the volume across a major version?"
      ]
    }
  ],
  "password": [
    {
      "construct": "POSTGRES_PASSWORD: ${DB_PASSWORD:?required}",
      "mechanics": "Compose expands `DB_PASSWORD` before creating the container and rejects an unset or empty value. The resulting `POSTGRES_PASSWORD` sets the initial database superuser password when the official image initializes an empty data directory.",
      "failureMode": "If `DB_PASSWORD` is missing or empty, Compose fails before startup. If you misspell `POSTGRES_PASSWORD`, interpolation can succeed but fresh initialization fails under the default authentication setup.",
      "misconception": "The host variable can be called `DB_PASSWORD`; the image expects `POSTGRES_PASSWORD`. Changing it does not rotate the password in an existing database.",
      "answer": "I require a nonempty host-side value during Compose interpolation and pass it under the name the image reads. Once a persistent cluster exists, I rotate the actual database credential separately.",
      "followUps": [
        "What does omitting the colon in `:?` change?",
        "How would you avoid passing the password via a container environment variable?"
      ]
    }
  ],
  "ports": [
    {
      "construct": "\"127.0.0.1:5432:5432\"",
      "mechanics": "Compose publishes host IPv4 loopback port 5432 to TCP port 5432 in the container. A sibling on the Compose network can use `db:5432` without any host port publication.",
      "failureMode": "Omitting the host IP normally publishes on all host interfaces, which can expose the listener outside the machine. An existing listener on the requested host address/port can make startup fail.",
      "misconception": "The first 5432 is the host port; the second is the container port. The mapping does not configure Postgres or its authentication.",
      "answer": "I publish to host loopback so my local Go process can connect without publishing the service on all host interfaces. Other containers on the shared network go straight to `db:5432`, so an all-container setup may not need `ports:` at all.",
      "followUps": [
        "If host port 5432 is taken, what changes in Compose and in the host DSN?",
        "Why does `127.0.0.1` inside the app container point somewhere different?"
      ]
    }
  ],
  "health": [
    {
      "construct": "healthcheck.test: [\"CMD\", \"pg_isready\", \"-h\", \"127.0.0.1\", \"-U\", \"postgres\"]",
      "mechanics": "Docker runs the command inside the database container without a shell. `-h 127.0.0.1` selects TCP; exit 0 means accepting connections, 1 means rejecting, 2 means no response, and 3 means no attempt was made. With this policy Docker waits five seconds before the first check and between completed checks, times out each probe after three seconds, and marks the container unhealthy after eight consecutive failures.",
      "failureMode": "Without a readiness probe, a running container can be reported before it accepts TCP. A socket-only probe may also see the image’s temporary server during initialization.",
      "misconception": "`-U postgres` does not make this an authentication test. A successful probe does not prove the app user can log in or queries can see migrated tables.",
      "answer": "I probe TCP inside the container so I don’t confuse the temporary initialization socket with a ready network listener. Then I separately verify application credentials and schema with a real query.",
      "followUps": [
        "How would you check the app role and schema rather than just server readiness?",
        "Does marking a container unhealthy restart it automatically?"
      ]
    }
  ],
  "startDB": [
    {
      "construct": "docker compose up -d --wait db",
      "mechanics": "Compose starts the selected `db` service and any declared dependencies. `--wait` implies detached mode and returns only once selected services meet the running or healthy condition; a service with a health check must be healthy.",
      "failureMode": "Without the wait, the command can return before Postgres accepts TCP, so a host-side smoke test can hit connection refused. Without a health check, waiting for a running container is not sufficient to prove readiness.",
      "misconception": "This waits at startup. It does not apply migrations, restart an unhealthy database, or keep later callers safe from a DB outage.",
      "answer": "I use `--wait` as a startup gate for my local integration tests. That gate is meaningful because the DB has a TCP health check, but the app still needs to handle disconnects after startup.",
      "followUps": [
        "How do you bound the wait time?",
        "How do you distinguish an unhealthy service from a broken application DSN?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
