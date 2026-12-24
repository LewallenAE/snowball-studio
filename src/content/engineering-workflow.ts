import {
  localEnvExample,
  localGitignore,
  type DatabaseSetup,
} from "./local-database";
import { applySprintSql, sprintSqlTargets } from "./sprint-file-targets";

export type FileBlock = { file: string; source: string; note?: string };
export type Placement = {
  file: string;
  verify: string;
  note?: string;
  setup?: readonly FileBlock[];
  beforeVerify?: readonly { text: string; code?: string }[];
  databaseSetup?: DatabaseSetup;
};

const root = "Terminal (repo root)";
const local = "go run ./cmd/server";
const compose = "docker compose config --quiet";
const pgImports = '"context"; "github.com/jackc/pgx/v5/pgxpool"';
const header = (pkg: string, imports: string) =>
  `package ${pkg}\n\nimport (\n${imports
    .split("; ")
    .map((name) => "\t" + name)
    .join("\n")}\n)`;
const group = (
  map: Record<string, Placement>,
  ids: string,
  placement: Placement,
) => {
  for (const id of ids.split(" ")) map[id] = placement;
};

export const playerFunction =
  "func InsertAndRead(ctx context.Context, pool *pgxpool.Pool, id, initial int64) (int64, error)";
export const claimFunction =
  "func Grant(ctx context.Context, pool *pgxpool.Pool, id int64, key string, award int64) error";
export const replayFixturePrefix = `func TestGrantReplay(t *testing.T) {
    ctx, pool := testPool(t)
    const id int64 = 4001
    if _, err := InsertAndRead(ctx, pool, id, 0); err != nil { t.Fatal(err) }
    t.Cleanup(func() { removeTestPlayer(t, pool, id) })`;
export const raceFixturePrefix = `func TestClaimRace(t *testing.T) {
    ctx, pool := testPool(t)
    const id int64 = 6001
    t.Cleanup(func() { removeTestPlayer(t, pool, id) })`;

export const poolHeader = header("db", pgImports + '; "time"');
export const playerHeader = header("store", pgImports);
export const claimHeader = header("store", pgImports);
export const replayTestHeader = header("store", '"testing"');
export const raceTestHeader = header("store", '"testing"; "time"');
export const workerTestHeader = header(
  "store",
  '"context"; "errors"; "os"; "os/exec"; "testing"; "time"; "idle-engine/internal/db"',
);
export const laterClaimHeader = header(
  "store",
  pgImports +
    '; "time"; "github.com/jackc/pgx/v5"; "idle-engine/internal/reward"',
);
export const enqueueHeader = header("store", pgImports + '; "time"');
export const workHeader = header(
  "store",
  pgImports + '; "time"; "errors"; "github.com/jackc/pgx/v5"',
);
export const loopHeader = header(
  "worker",
  pgImports + '; "time"; "idle-engine/internal/store"',
);
export const routeHeader = header("httpapi", '"net/http"');
export const handlerHeader = header(
  "httpapi",
  '"context"; "net/http"; "strconv"; "time"',
);
const integration = (name: string) =>
  `go test -race ./internal/store -run '^${name}$' -count=1 -v`;

export const fixtureFile = `package store

import (
    "context"
    "os"
    "testing"
    "time"

    "github.com/jackc/pgx/v5/pgxpool"
    "idle-engine/internal/db"
)

// Point IDLE_TEST_DATABASE_URL at a disposable database, never production.
func testPool(t *testing.T) (context.Context, *pgxpool.Pool) {
    t.Helper()
    url := os.Getenv("IDLE_TEST_DATABASE_URL")
    if url == "" { t.Skip("set IDLE_TEST_DATABASE_URL to a disposable database with the migrations applied") }
    ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
    t.Cleanup(cancel)
    pool, err := db.OpenPool(ctx, url)
    if err != nil { t.Fatal(err) }
    t.Cleanup(pool.Close)
    return ctx, pool
}

func removeTestPlayer(t *testing.T, pool *pgxpool.Pool, id int64) {
    t.Helper()
    ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
    defer cancel()
    if _, err := pool.Exec(ctx, "DELETE FROM claims WHERE player_id = $1", id); err != nil {
        t.Errorf("cleanup claims: %v", err)
    }
    if _, err := pool.Exec(ctx, "DELETE FROM players WHERE id = $1", id); err != nil {
        t.Errorf("cleanup player: %v", err)
    }
}`;

export const probeMain = `package main

import (
    "context"
    "errors"
    "fmt"
    "log"
    "os"
    "time"

    "idle-engine/internal/db"
    "idle-engine/internal/store"
)

func run() error {
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    url := os.Getenv("DATABASE_URL")
    if url == "" { return errors.New("DATABASE_URL is required") }
    pool, err := db.OpenPool(ctx, url)
    if err != nil { return err }
    defer pool.Close()

    // Local demo only; reserve this unused ID in your disposable DB.
    gold, err := store.InsertAndRead(ctx, pool, 101, 25)
    if err != nil { return err }
    fmt.Println(gold)
    return nil
}

func main() {
    if err := run(); err != nil { log.Fatal(err) }
}`;

export const fixedGrant = `    claim := func(ctx context.Context, id int64, key string) error {
        return store.Grant(ctx, pool, id, key, reward.Credits(4))
    }`;
export const timedGrant = `    claim := func(ctx context.Context, id int64, key string) error {
        return store.ClaimElapsed(ctx, pool, id, key, time.Now())
    }`;

export const serverMain = `package main

import (
    "context"
    "errors"
    "log"
    "net/http"
    "os"
    "os/signal"
    "syscall"
    "time"

    "idle-engine/internal/db"
    httpapi "idle-engine/internal/http"
    "idle-engine/internal/reward"
    "idle-engine/internal/store"
)

func run(ctx context.Context) error {
    url := os.Getenv("DATABASE_URL")
    if url == "" { return errors.New("DATABASE_URL is required") }
    pool, err := db.OpenPool(ctx, url)
    if err != nil { return err }
    defer pool.Close()

${fixedGrant}
    server := &http.Server{
        Addr: "127.0.0.1:8080",
        Handler: httpapi.NewClaimMux(httpapi.NewClaimHandler(claim)),
        ReadHeaderTimeout: 5 * time.Second,
        ReadTimeout: 10 * time.Second,
        WriteTimeout: 10 * time.Second,
        IdleTimeout: 30 * time.Second,
    }
    serveErr := make(chan error, 1)
    go func() { serveErr <- server.ListenAndServe() }()
    select {
    case err := <-serveErr:
        return err
    case <-ctx.Done():
        // Do not derive the drain timeout from the already canceled signal context.
        shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        if err := server.Shutdown(shutdownCtx); err != nil {
            _ = server.Close()
            return err
        }
        if err := <-serveErr; !errors.Is(err, http.ErrServerClosed) { return err }
        return nil
    }
}

func main() {
    ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
    defer stop()
    if err := run(ctx); err != nil { log.Fatal(err) }
}`;

export const workerMain = `package main

import (
    "context"
    "errors"
    "log"
    "os"
    "os/signal"
    "syscall"

    "idle-engine/internal/db"
    "idle-engine/internal/worker"
)

func run(ctx context.Context) error {
    url := os.Getenv("DATABASE_URL")
    if url == "" { return errors.New("DATABASE_URL is required") }
    pool, err := db.OpenPool(ctx, url)
    if err != nil { return err }
    defer pool.Close()
    return worker.Run(ctx, pool)
}

func main() {
    ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
    defer stop()
    if err := run(ctx); err != nil && !errors.Is(err, context.Canceled) { log.Fatal(err) }
}`;

const block = (file: string, source: string, note?: string): FileBlock => ({
  file,
  source,
  note,
});
const go = (
  file: string,
  verify: string,
  note?: string,
  setup?: readonly FileBlock[],
  beforeVerify?: Placement["beforeVerify"],
): Placement => ({ file, verify, note, setup, beforeVerify });
const prepend = (file: string, source: string) =>
  block(file, source, "File header. Add the lesson code below it once.");
const testNote =
  "Run against a disposable migrated database, not production. Set IDLE_TEST_DATABASE_URL. Require a named PASS, not SKIP.";
const startupNote =
  "Run from the module root. Set DATABASE_URL to the local database; apply migrations before starting the app.";

const sprint: Record<string, Placement> = {
  dirs: go(
    root,
    "test -d internal/store",
    "Create your package directories from the module root.",
  ),
  tree: go(
    root,
    "ls -d internal/*",
    "Create cmd/server before adding the entry point: mkdir -p cmd/server.",
  ),
  mod: go(
    root,
    "go list -m",
    "This command writes go.mod. The examples use the module path idle-engine.",
  ),
  riMain: go(
    "cmd/server/main.go",
    local,
    "Start with this entry point. Unit 05 replaces it with the HTTP wiring. If you already have a root main.go, move it here rather than leaving two copies.",
    [
      block(
        ".gitignore",
        localGitignore,
        "Keep local secrets and binaries out of version control.",
      ),
    ],
  ),
  riReward: go(
    "internal/reward/reward.go",
    "go test -race ./internal/reward",
    undefined,
    [prepend("internal/reward/reward.go", "package reward")],
  ),
  riTest: go(
    "internal/reward/reward_test.go",
    "go test -race -v ./internal/reward",
    "Keep tests in package reward with the pure function.",
    [prepend("internal/reward/reward_test.go", "package reward")],
  ),
  driver: go(
    root,
    "go list -m github.com/jackc/pgx/v5",
    "Commit go.mod and go.sum.",
  ),
  startDB: go(
    root,
    "docker compose ps db",
    "The service should report healthy. Connectivity and credentials are verified by the Go probe.",
  ),
  riPool: go(
    "internal/db/pool.go",
    "go test -race ./internal/db",
    "Compile the helper now. Unit 03’s dbprobe verifies a real connection after the schema and store are ready.",
    [prepend("internal/db/pool.go", poolHeader)],
  ),
  riPlayerLoad: go(
    "internal/store/player.go",
    "go run ./cmd/dbprobe",
    "InsertAndRead lives in the store. The separate dbprobe command is only a local smoke check; the web service does not seed data on boot.",
    [
      block(
        "internal/store/player.go",
        playerHeader +
          "\n\n" +
          playerFunction +
          " {\n    // Paste the worked body here.\n}",
        "Wrap the lesson body here.",
      ),
      block(
        "cmd/dbprobe/main.go",
        probeMain,
        "Use this local-only program to check that a row can be written and read. The example uses ID 101; use a fresh ID when repeating it.",
      ),
    ],
    [
      {
        text: "From the repo root, create the probe directory:",
        code: "mkdir -p cmd/dbprobe",
      },
      {
        text: "In the Reference file selector above, choose cmd/dbprobe/main.go. Save that full example at:",
        code: "cmd/dbprobe/main.go",
      },
      {
        text: "Keep the store code in internal/store/player.go. With local Postgres running, export DATABASE_URL and apply migrations/001_players.sql before running the probe. With an unused fixture ID, it should print 25.",
      },
    ],
  ),
  riTx: go(
    "internal/store/claim.go",
    "go test -race ./internal/store",
    "Add the transaction inside Grant. The next card replaces the placeholder and skeleton commit together.",
    [
      block(
        "internal/store/claim.go",
        claimHeader +
          "\n\n" +
          claimFunction +
          " {\n    // Paste the transaction skeleton here.\n}",
        "Wrap the lesson body here.",
      ),
    ],
  ),
  riAtomic: go(
    "internal/store/claim.go",
    integration("TestGrantReplay"),
    "Use this complete version of claim.go in place of the previous skeleton. Build the next lesson’s test before verifying.",
  ),
  riReplayTest: go(
    "internal/store/claim_test.go",
    integration("TestGrantReplay"),
    testNote,
    [
      block(
        "internal/store/testdb_test.go",
        fixtureFile,
        "Shared integration test setup; add once.",
      ),
      block(
        "internal/store/claim_test.go",
        replayTestHeader +
          "\n\n" +
          replayFixturePrefix +
          "\n    // Paste the test body here.\n}",
        "Wrap the lesson body here.",
      ),
    ],
  ),
  riRoute: go(
    "internal/http/router.go",
    "go test -race ./internal/http",
    "This directory declares package httpapi to distinguish it from net/http.",
    [prepend("internal/http/router.go", routeHeader)],
  ),
  riHandle: go(
    "internal/http/claim.go",
    local,
    "Keep SQL and the four-minute policy out of the HTTP package.",
    [
      prepend("internal/http/claim.go", handlerHeader),
      block(
        "cmd/server/main.go",
        serverMain,
        startupNote + " Replace the Unit 01 diagnostic main.",
      ),
    ],
  ),
  riSmoke: go(
    root,
    'psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT gold FROM players WHERE id = 1"',
    "Before sending the worked POSTs, start the server and seed test player 1 at zero. The SELECT should show 12.",
    [
      block(
        root,
        'psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "INSERT INTO players (id, gold) VALUES (1, 0)"',
        "Seed a fresh player in your local database before running the request twice.",
      ),
    ],
  ),
  riHTTPTest: go(
    "internal/http/claim_test.go",
    "go test -race ./internal/http -run '^TestClaimHTTP$' -count=1",
    "The real router and handler use a test callback. No database or listener is needed.",
  ),
  riCreditThrough: go(
    "internal/store/elapsed.go",
    "go test -race ./internal/store",
    undefined,
    [prepend("internal/store/elapsed.go", laterClaimHeader)],
  ),
  riTimestampRequest: go(
    "internal/store/elapsed.go",
    local,
    "The complete elapsed.go now includes ClaimElapsed. Update the server wiring shown below it; the HTTP handler stays unchanged.",
    [
      block(
        "cmd/server/main.go",
        timedGrant,
        "Replace the previous claim callback inside run. Keep the same handler and router.",
      ),
    ],
  ),
  riRace: go(
    "internal/store/elapsed_test.go",
    integration("TestClaimRace"),
    testNote,
    [
      block(
        "internal/store/elapsed_test.go",
        raceTestHeader +
          "\n\n" +
          raceFixturePrefix +
          "\n    // Paste the test body here.\n}",
        "Use testPool from Unit 04.",
      ),
    ],
  ),
  riJobEnqueue: go(
    "internal/store/enqueue.go",
    "go test -race ./internal/store",
    "This function is the producer boundary. Do not automatically seed jobs on command startup.",
    [prepend("internal/store/enqueue.go", enqueueHeader)],
  ),
  riJobStep: go(
    "internal/store/reward_job.go",
    "go test -race ./internal/store",
    "The store owns the transaction and invokes the optional hook only in the test.",
    [prepend("internal/store/reward_job.go", workHeader)],
  ),
  riJobLoop: go(
    "internal/worker/worker.go",
    "go run ./cmd/worker",
    "The worker controls cadence and delegates all SQL to the store.",
    [
      prepend("internal/worker/worker.go", loopHeader),
      block(
        "cmd/worker/main.go",
        workerMain,
        startupNote + " Ctrl-C cancels the worker.",
      ),
    ],
    [
      {
        text: "From the repo root, create the worker command directory:",
        code: "mkdir -p cmd/worker",
      },
      {
        text: "In the Reference file selector above, choose cmd/worker/main.go. Save that full example at:",
        code: "cmd/worker/main.go",
      },
      {
        text: "Export DATABASE_URL for local Postgres and apply the four sprint migrations before starting the worker.",
      },
    ],
  ),
  riJobRecovery: go(
    "internal/store/worker_integration_test.go",
    integration("TestRewardWorkerRecovery"),
    "Set RAVEN_TEST_DB_URL to a fresh, disposable database with all four migrations. Require a non-skipped PASS.",
    [prepend("internal/store/worker_integration_test.go", workerTestHeader)],
  ),
};
group(
  sprint,
  "compose password ports health",
  go(
    "compose.yaml",
    compose,
    "All four Compose lessons use this same complete compose.yaml. Each drill practices only its featured lines.",
  ),
);
sprint.health = {
  ...sprint.health,
  setup: [
    block(
      "compose.yaml",
      "    volumes:\n      - idle-engine-data:/var/lib/postgresql/data\nvolumes:\n  idle-engine-data:",
      "Append after the db health check. The first volumes key belongs to db; the second is top-level. Preserve this volume across container replacements.",
    ),
  ],
};
for (const [id, file] of Object.entries(sprintSqlTargets))
  if (file)
    sprint[id] = go(
      file,
      applySprintSql(file),
      "Apply once, in order, against local Postgres. In production, run migrations as a release step with a migration tool, never on API boot.",
    );

const backend: Record<string, Placement> = {};
const place = (ids: string, file: string, verify: string, note?: string) =>
  group(backend, ids, go(file, verify, note));
const pkg = (name: string) => `go test -race ./internal/${name}`;
place("dirs tree", root, "ls -d internal/*");
place("mod", root, "go list -m", "Creates go.mod.");
place(
  "driver",
  root,
  "go list -m github.com/jackc/pgx/v5",
  "Changes go.mod and go.sum.",
);
place(
  "compose password ports health",
  "compose.yaml",
  compose,
  "Combine these fragments under db in one Compose file.",
);
place("startDB", root, "docker compose ps db");
place(
  "factory parse size life idle pool probeLimit probeCtx probeCancel ping probeGuard",
  "internal/db/pool.go",
  pkg("db"),
  "Assemble these statements in the pool constructor. Only Ping needs the child probe context.",
);
place(
  "env fallback close",
  "cmd/server/main.go",
  local,
  "Read configuration and own the lifetime of the pool. Close the pool on probe failure in the DB helper, or after the server drains in main.",
);
place(
  "single one missing exec affected remove many rowsClose next scan rowsErr",
  "internal/store/player.go",
  pkg("store"),
  "Use the supplied lab schema with players.balance. This is a separate fixture from the Idle Engine sprint's players.gold.",
);
place(
  "mux route",
  "internal/http/router.go",
  pkg("http"),
  "Assemble in package httpapi using the real handlers.",
);
place(
  "path cap decoder decode bad",
  "internal/http/claim.go",
  pkg("http"),
  "Inside the handler, validate and delegate through the injected operation. Do not issue SQL here.",
);
place(
  "httpRequestLog",
  "internal/http/middleware.go",
  pkg("http"),
  "Wrap the mux in main; test via httptest.",
);
place(
  "server ReadHeaderTimeout ReadTimeout WriteTimeout IdleTimeout serve serveExit signals waitSignal fresh shutdown",
  "cmd/server/main.go",
  local,
  "Compose the HTTP server and its dependencies; the struct fields go inside the server literal.",
);
place(
  "tx undo balanceLock ledger deltaSQL credit pgerr andGuard duplicate finish",
  "internal/store/claim.go",
  pkg("store"),
  "Use one transaction per storage operation. The SQL fragments with placeholders belong in a tx call, not psql.",
);
place(
  "contention",
  "internal/store/claim_test.go",
  pkg("store"),
  "Use an isolated migrated DB with seeded rows; do not target production.",
);
place(
  "forever worker workers",
  "internal/worker/worker.go",
  pkg("worker"),
  "Assemble the lifecycle loop separately from SQL. Inject the store operation.",
);
place(
  "claim leaseOwner leaseWrite ownerSQL fence",
  "internal/store/job.go",
  pkg("store"),
  "DML with binds belongs in the store; supply the matching SQL as a string in the repository operation.",
);
place(
  "requestGo handler",
  "internal/http/feed.go",
  pkg("http"),
  "Take the context from the request and pass it to the store.",
);
place(
  "pageQuery",
  "internal/store/feed.go",
  pkg("store"),
  "Receive context.Context as an argument. The store does not import net/http.",
);
place(
  "identifier columns source bulk",
  "internal/store/seed.go",
  pkg("store"),
  "Bulk copy belongs in a local fixture or explicit seed operation, not startup.",
);
place(
  "bench alloc",
  "internal/store/feed_test.go",
  "go test ./internal/store -run '^$' -bench . -benchmem",
);
place(
  "benchcmd",
  root,
  "go test ./internal/store -run '^$' -bench . -benchmem",
);
place(
  "stage contextDir static runtime nonroot entry",
  "Dockerfile",
  "docker build -t idle-engine .",
  "Assemble the complete build and runtime stages before building.",
);
place(
  "ci service steps",
  ".github/workflows/ci.yml",
  "go test -race ./...",
  "Run the underlying test locally; commit the complete workflow to exercise GitHub Actions.",
);
backend.leaseJobSchema = go(
  "migrations/001_lease_queue.sql",
  applySprintSql("migrations/001_lease_queue.sql").replace(
    "$DATABASE_URL",
    "$LEASE_TEST_DB_URL",
  ),
  "Dedicated lease lab. Apply the players test fixture first; seed demo rows separately.",
  [
    block(
      "testdata/lease_players.sql",
      "CREATE TABLE players (id bigint PRIMARY KEY, gold bigint NOT NULL DEFAULT 0);",
      'Apply only in the disposable lease DB: psql "$LEASE_TEST_DB_URL" -v ON_ERROR_STOP=1 -f testdata/lease_players.sql',
    ),
  ],
);
place(
  "leaseJobClaim leaseJobPay leaseJobDone",
  "internal/store/lease.go",
  pkg("store"),
  "Use the dedicated lease fixture. Keep the storage operations together; the test invokes the handoff wrapper.",
);
place(
  "leaseJobCrash",
  "internal/store/lease_integration_test.go",
  integration("TestLeaseWorkerRecovery"),
  "Set LEASE_TEST_DB_URL to the dedicated disposable lease fixture database. Verify the crash case did not skip.",
);

const platform: Record<string, Placement> = {};
function platformGo(ids: string, file: string, note: string) {
  group(platform, ids, go(file, pkg(file.split("/")[1]), note));
}
platformGo(
  "log",
  "internal/worker/worker.go",
  "Add to the worker operation after taking the supplied job context.",
);
platformGo(
  "keyType keyValue request identity forwardReq",
  "internal/http/auth.go",
  "Add type declarations at package scope and request/context statements in the middleware. Pass the resulting request forward.",
);
platformGo(
  "group flight",
  "internal/service/loader.go",
  "Supply the loader and scope the key to the tenant and resource.",
);
platformGo(
  "bucket client allow evict ticker sweep",
  "internal/ratelimit/limiter.go",
  "Assemble the limiter under one mutex; run the sweep with a cancellable context.",
);
platformGo(
  "jitter expiry",
  "internal/cache/expiry.go",
  "Assemble the TTL calculation in the cache write path.",
);
platformGo(
  "backoff delay dlq",
  "internal/worker/retry.go",
  "Run retry and dead-letter tests with a fake queue and controllable time.",
);
platformGo(
  "dispatch execute cleanup",
  "internal/executor/docker.go",
  "Assemble a command adapter with a deadline. Use a fake command adapter for package tests; do not require a real container for a unit test.",
);
platformGo(
  "observe reconcile",
  "internal/controller/jobs.go",
  "Use the same typed job client across read and reconcile. Handle read errors separately from NotFound.",
);
group(
  platform,
  "ready live",
  go(
    "deploy/k8s/worker-deployment.yaml",
    "kubectl apply --dry-run=client -f deploy/k8s/worker-deployment.yaml",
    "Merge under the worker container in spec.template.spec.containers. Use a configured dev cluster; the complete Deployment and corresponding HTTP health routes must exist.",
  ),
);
group(
  platform,
  "job",
  go(
    "deploy/k8s/eval-job.yaml",
    "kubectl apply --dry-run=client -f deploy/k8s/eval-job.yaml",
    "Use a configured dev cluster and the complete Job manifest, not a partial container definition.",
  ),
);

export function lessonPlacement(
  track: number,
  id: string,
): Placement | undefined {
  const placement = (
    { 0: sprint, 3: backend, 6: platform } as Record<
      number,
      Record<string, Placement>
    >
  )[track]?.[id];
  if (!placement) return undefined;

  const composeLesson = [
    "compose",
    "password",
    "ports",
    "health",
    "startDB",
  ].includes(id);
  const envFiles = id === "password" || id === "startDB";
  let databaseSetup: DatabaseSetup | undefined;
  if (track === 0) {
    if (["riReplayTest", "riAtomic", "riRace"].includes(id))
      databaseSetup = "integration";
    else if (id === "riJobRecovery") databaseSetup = "worker";
    else if (
      composeLesson ||
      sprintSqlTargets[id] ||
      [
        "riPool",
        "riPlayerLoad",
        "riHandle",
        "riSmoke",
        "riTimestampRequest",
        "riJobLoop",
      ].includes(id)
    )
      databaseSetup = "local";
  } else if (track === 3) {
    if (id.startsWith("leaseJob")) databaseSetup = "lease";
    else if (["ci", "service", "steps"].includes(id)) databaseSetup = "ci";
    else if (
      composeLesson ||
      [
        "env",
        "fallback",
        "close",
        "serve",
        "shutdown",
        "contention",
        "benchcmd",
      ].includes(id)
    )
      databaseSetup = "local";
  }

  if (!databaseSetup) return placement;
  return {
    ...placement,
    databaseSetup,
    setup: envFiles
      ? [
          ...(placement.setup ?? []),
          block(
            ".env.example",
            localEnvExample,
            "Commit this placeholder-only template. Your .env copy stays local.",
          ),
          block(
            ".gitignore",
            localGitignore,
            "Add these rules if they are not already present; keep your other ignore rules.",
          ),
        ]
      : placement.setup,
  };
}
