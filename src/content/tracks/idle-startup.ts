import type { Concept, Unit, SemanticClause } from "../types";
const row = (
  clause: string,
  construct: string,
  consequence: string,
): SemanticClause => ({ clause, construct, consequence });
const concepts: Concept[] = [
  {
    id: "layout",
    concept_name: "Storage import boundary",
    requires: [],
    example: "mkdir -p cmd/raven internal/store",
    clauses: [
      row(
        "mkdir -p",
        "POSIX directory creation with parent creation",
        "Makes a fresh checkout usable and tolerates a second run. A regular file occupying either path still fails the build.",
      ),
      row(
        "cmd/raven",
        "Go executable layout convention",
        "Keeps process startup separate from storage behavior. A directory alone does not produce an executable.",
      ),
      row(
        "internal/store",
        "Go internal package import restriction",
        "Go restricts imports to the tree rooted above internal. Moving it under cmd/raven would prevent a sibling worker from importing it.",
      ),
    ],
    failure:
      "A worker added beside the API cannot import storage because the internal boundary was placed under the API command.",
    interview:
      "I place shared storage under the repository root’s internal directory so both commands can use it while external consumers cannot depend on it.",
    explain:
      "Why does the location of the private directory decide whether a second command can import storage?",
    rubric: [
      "Identify the parent of internal as the visibility root.",
      "Distinguish compiler-enforced import visibility from the command-directory convention.",
    ],
  },
  {
    id: "module",
    concept_name: "Canonical module identity",
    requires: ["layout"],
    example: "go mod init example.com/idle-engine",
    clauses: [
      row(
        "go mod init",
        "Go module manifest initialization",
        "Writes go.mod in the current directory. Running it inside storage creates an unintended nested module.",
      ),
      row(
        "example.com/idle-engine",
        "Module path prefix",
        "Local packages use this prefix, including example.com/idle-engine/internal/store. An inconsistent prefix can trigger remote dependency resolution.",
      ),
    ],
    failure:
      "An accidental second manifest causes root-level package discovery to skip the store. Repeating initialization in the same directory also fails.",
    interview:
      "The module path defines import identity. I initialize it once at the root and commit the manifest.",
    explain:
      "Why can a root build overlook a package even though its files are present?",
    rubric: [
      "Describe nested module boundaries.",
      "Explain why initialization runs only once.",
    ],
  },
  {
    id: "ready",
    concept_name: "TCP server readiness",
    requires: [],
    example:
      'image: postgres:17\nhealthcheck:\n  test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-t", "2"]\n  interval: 3s\n  timeout: 3s\n  retries: 5',
    clauses: [
      row(
        "postgres:17",
        "Docker image major-version tag",
        "Keeps the development server on major 17. This tag does not pin an immutable patch or digest.",
      ),
      row(
        '["CMD", "pg_isready", …]',
        "Compose exec-form health probe",
        "Runs the PostgreSQL status client directly inside the database container. Exit zero means accepting connections, even if application credentials are wrong.",
      ),
      row(
        "-h 127.0.0.1 -p 5432",
        "PostgreSQL TCP host and port options",
        "Forces a TCP probe instead of a local socket. Loopback tests the database container, not DNS or routing from the API container.",
      ),
      row(
        "-t 2",
        "Client connection wait in seconds",
        "Returns control before the outer three-second cap so the client can report no response.",
      ),
      row(
        "interval: 3s · timeout: 3s · retries: 5",
        "Compose health-state policy",
        "Limits individual probe duration and tolerates transient failures. It neither restarts the API nor bounds its connection attempts.",
      ),
    ],
    failure:
      "Compose reports healthy while the API uses a revoked password. A status probe cannot prove application authentication.",
    interview:
      "I use a local TCP probe for server readiness and a separate authenticated check from the service for application readiness.",
    explain:
      "A healthy database container and a failing API can coexist. Give two reasons.",
    rubric: [
      "Explain what a successful TCP status check proves.",
      "Identify an authentication failure and a separate network-path failure it misses.",
    ],
  },
  {
    id: "dsn",
    concept_name: "Development-only connection fallback",
    requires: [],
    example:
      'dsn := os.Getenv("DATABASE_URL")\nif dsn == "" && localDev {\n    dsn = localURL\n}\nif dsn == "" {\n    return nil, errors.New("database configuration missing")\n}',
    clauses: [
      row(
        'os.Getenv("DATABASE_URL")',
        "Go process environment lookup",
        "Unset and explicitly empty both yield an empty string. Passing it to the driver can activate implicit connection defaults.",
      ),
      row(
        'dsn == "" && localDev',
        "Explicit development policy guard",
        "Only a caller that opted into local development may use the supplied local address. A production typo cannot silently redirect writes.",
      ),
      row(
        'return nil, errors.New("database configuration missing")',
        "Non-secret configuration rejection",
        "Rejects an empty fallback too. Logging the original connection string could expose a password.",
      ),
    ],
    failure:
      "An empty production setting silently selects an unexpected database through driver defaults. The service appears healthy against the wrong data.",
    interview:
      "I allow a development fallback only behind an explicit switch and fail before parsing when neither source provides a value.",
    explain:
      "Why reject an empty production setting before invoking the driver?",
    rubric: [
      "Describe the risk of implicit driver defaults.",
      "Explain both the explicit development guard and the final empty check.",
    ],
  },
  {
    id: "parse",
    concept_name: "Validated pool configuration",
    requires: ["dsn"],
    example:
      'cfg, err := pgxpool.ParseConfig(dsn)\nif err != nil {\n    return nil, errors.New("invalid database configuration")\n}',
    clauses: [
      row(
        "pgxpool.ParseConfig(dsn)",
        "pgx/v5 package function returning (*pgxpool.Config, error)",
        "Constructs a driver-initialized configuration including defaults. A hand-built zero configuration can panic when passed to the configured constructor.",
      ),
      row(
        "if err != nil",
        "Parse failure branch",
        "Stops before dereferencing an invalid configuration. Parsing cannot verify passwords or reachability.",
      ),
      row(
        'errors.New("invalid database configuration")',
        "Sanitized boundary error",
        "Avoids echoing malformed credential text. The deliberate tradeoff is loss of the driver’s error chain here.",
      ),
    ],
    failure:
      "An invalid port triggers a parse error. Ignoring it changes an actionable configuration failure into a startup panic.",
    interview:
      "Parsing gives me initialized driver settings to tune before opening the pool. It does not prove a connection can be established.",
    explain:
      "What does parsing establish, and why avoid returning the raw parse error?",
    rubric: [
      "Separate syntactic validation from authentication.",
      "Explain why a malformed connection string can expose credentials.",
    ],
  },
  {
    id: "size",
    concept_name: "Replica-aware connection ceiling",
    requires: ["parse"],
    example: "cfg.MaxConns = 8\ncfg.MinConns = 0",
    clauses: [
      row(
        "cfg.MaxConns = 8",
        "pgxpool.Config int32 per-pool upper bound",
        "From 60 available slots reserve 12 for other users. Six simultaneous pools including rollout overlap can each use at most floor((60 − 12) / 6) = 8.",
      ),
      row(
        "cfg.MinConns = 0",
        "pgxpool.Config int32 minimum pool population",
        "Overrides any configured warm minimum. Avoids a permanent idle floor but allows cold acquisition latency.",
      ),
    ],
    failure:
      "Sizing for four steady replicas gives 12 each. During a six-replica rollout the service could request 72 slots against its budget of 48.",
    interview:
      "I budget the peak number of pools, including rollout overlap. A ceiling is a safety bound, not a throughput target.",
    explain:
      "Why is a cap of twelve unsafe when four replicas expand to six during rollout?",
    rubric: [
      "Compute 48 usable slots and eight per pool.",
      "Explain that the ceiling applies per pool and zero minimum permits cold starts.",
    ],
  },
  {
    id: "deadline",
    concept_name: "Shared startup deadline",
    requires: ["size"],
    example:
      "probe, cancel := context.WithTimeout(parent, 5*time.Second)\ndefer cancel()",
    clauses: [
      row(
        "context.WithTimeout(parent, 5*time.Second)",
        "Go context constructor returning (context.Context, context.CancelFunc)",
        "Derives one budget shared by construction and probing. A caller with two seconds remaining still has only two seconds.",
      ),
      row(
        "defer cancel()",
        "Deferred context.CancelFunc invocation",
        "Releases timer and parent references when startup returns early. It does not close the pool or forcibly interrupt arbitrary work.",
      ),
    ],
    failure:
      "Giving each stage a fresh five-second timer can exceed the readiness budget. Starting from a background context also ignores shutdown.",
    interview:
      "I pass one derived context through both operations and cancel it on every return. The deadline bounds cooperative operations, not arbitrary cleanup.",
    explain:
      "Why might a five-second timeout expire after two seconds, and what does cancellation release?",
    rubric: [
      "Explain inheritance of the earlier deadline.",
      "Separate timer cleanup from pool closure.",
    ],
  },
  {
    id: "open",
    concept_name: "Configured pool construction",
    requires: ["deadline"],
    example:
      'pool, err := pgxpool.NewWithConfig(probe, cfg)\nif err != nil {\n    return nil, fmt.Errorf("construct pool: %w", err)\n}',
    clauses: [
      row(
        "pgxpool.NewWithConfig(probe, cfg)",
        "pgx/v5 constructor returning (*pgxpool.Pool, error)",
        "Consumes the tuned, parsed configuration. Calling a string-based constructor here would discard in-memory sizing changes.",
      ),
      row(
        'fmt.Errorf("construct pool: %w", err)',
        "Go wrapped initialization error",
        "Preserves the cause for internal inspection. The caller must redact driver errors at the logging boundary.",
      ),
    ],
    failure:
      "A valid configuration and an unreachable server can still produce a pool handle. Advertising readiness at this point admits traffic too early.",
    interview:
      "Construction creates a managed pool from the tuned config. I require an authenticated round trip before handing it to the service.",
    explain:
      "Why can startup return a pool handle while the database is unreachable?",
    rubric: [
      "Distinguish resource construction from an authenticated operation.",
      "Explain how re-parsing the original address loses the assigned cap.",
    ],
  },
  {
    id: "ping",
    concept_name: "Authenticated startup probe",
    requires: ["open"],
    example: "probeErr := pool.Ping(probe)",
    clauses: [
      row(
        "pool.Ping(probe)",
        "(*pgxpool.Pool).Ping(context.Context) error",
        "Acquires a connection, checks it and releases the acquisition. A wrong password or unreachable host can surface here despite a successful constructor.",
      ),
      row(
        "probeErr",
        "Go error from an application-path check",
        "The next branch must handle this error before publishing readiness. Success does not verify migrations, table privileges or future health.",
      ),
    ],
    failure:
      "A revoked password passes the container check. The first player login becomes the first authenticated connection attempt.",
    interview:
      "I probe through the actual application pool before accepting traffic. This proves connectivity at that moment, not schema compatibility.",
    explain: "What can still fail after this probe succeeds?",
    rubric: [
      "Explain authenticated acquisition and release.",
      "Name a missing privilege or missing migration as a separate concern.",
    ],
  },
  {
    id: "handoff",
    concept_name: "Pool ownership transfer",
    requires: ["ping"],
    example:
      'if probeErr != nil {\n    pool.Close()\n    return nil, fmt.Errorf("probe database: %w", probeErr)\n}\nreturn pool, nil',
    clauses: [
      row(
        "pool.Close()",
        "Blocking (*pgxpool.Pool).Close method",
        "Releases the rejected pool before returning. Close waits for borrowed connections, so it is not itself bounded by the probe context.",
      ),
      row(
        'fmt.Errorf("probe database: %w", probeErr)',
        "Wrapped connectivity failure",
        "Preserves cancellation and timeout identity for the caller. Never forward raw driver details to a public endpoint.",
      ),
      row(
        "return pool, nil",
        "Factory-to-caller resource handoff",
        "Leaves a successful pool open. Unconditional deferred closure inside the factory would invalidate the handle before its first use.",
      ),
    ],
    failure:
      "Repeated failed startup attempts retain unused pools. An overcorrection that defers closure in the factory instead shuts down every successful pool.",
    interview:
      "The factory owns the pool until the probe passes. It closes on rejection and transfers ownership only on success.",
    explain:
      "Where does the close belong on each path, and why can cleanup outlive the deadline?",
    rubric: [
      "Identify factory ownership on failure and caller ownership on success.",
      "Explain why an unconditional factory defer closes a successful result and why checked-out connections can delay closure.",
    ],
  },
  {
    id: "lifetime",
    concept_name: "Service-lifetime cleanup",
    requires: ["handoff"],
    example:
      "pool, err := openPool(parent, localDev, localURL)\nif err != nil {\n    return err\n}\ndefer pool.Close()\nreturn serve(parent, pool)",
    clauses: [
      row(
        "defer pool.Close()",
        "Deferred method call in the service owner",
        "Register only after construction succeeds. It runs when the service function returns, including on an ordinary serving error.",
      ),
      row(
        "serve(parent, pool)",
        "Provided blocking service function with shutdown contract",
        "Uses the long-lived parent instead of the expired probe context. The function must stop borrowers and return their connections before returning.",
      ),
    ],
    failure:
      "A service that retains the short startup context immediately cancels normal requests. A direct process exit inside the owner skips deferred cleanup.",
    interview:
      "The service owner keeps the pool alive while serving and closes after borrowers drain. The startup deadline never becomes the request lifetime.",
    explain:
      "Why should the service function return normally instead of exiting the process?",
    rubric: [
      "Explain when the deferred close runs.",
      "Identify the long-lived context and the requirement to drain borrowers.",
    ],
  },
];
const names = (...ids: string[]) =>
  ids.map((id) => concepts.find((c) => c.id === id)!.concept_name);
const code = (...ids: string[]) =>
  ids.map((id) => concepts.find((c) => c.id === id)!.example).join("\n");
export const startup: Unit = {
  id: "idle-startup",
  title: "Bring the player store online safely",
  baseline:
    "Assume basic Go control flow, package imports and error returns. Each exercise supplies its surrounding files. The store factory receives parent (context.Context), localDev (bool) and localURL (string), returning a pool pointer and an error. The fixture supplies context, errors, fmt, os, time and pgx/v5/pgxpool imports, pinned dependencies and a blocking serve function. Only the displayed fragments are assessed.",
  concepts,
  queue: [
    {
      incident:
        "A second command needs the same store, but the prototype put the store inside the first command’s private tree.",
      supplied:
        "Fresh repository root. The canonical project path is example.com/idle-engine. The command is raven and the shared package is store.",
      concepts: names("layout", "module"),
      task: "Write the two bootstrap commands. The first must tolerate pre-existing directories. The second runs once at the root.",
      reference: code("layout", "module"),
    },
    {
      incident:
        "The container dashboard turns green during an outage. Meanwhile a missing production setting silently redirects the service.",
      supplied:
        "The database service and factory shells are supplied. The environment setting is DATABASE_URL. The development switch and fallback are localDev and localURL. Use dsn as the result.",
      concepts: names("ready", "dsn"),
      task: "Supply the database service fragment for major 17 over loopback port 5432. Allow two seconds for the client, three for the outer check, three between checks and five failures. Then implement the factory’s configuration policy. Reject a missing production value.",
      reference: code("ready") + "\n\n" + code("dsn"),
    },
    {
      incident:
        "Two replacement processes start before the old fleet drains. The database begins refusing new sessions.",
      supplied:
        "The factory already resolved dsn. Use cfg and err. There are 80 slots, 20 reserved and five simultaneous pools at peak.",
      concepts: names("parse", "size"),
      task: "Reject malformed settings without exposing credentials. Set the largest safe per-pool ceiling and remove the warm minimum.",
      reference: code("parse", "size").replace("= 8", "= 12"),
    },
    {
      incident:
        "A deployment receives a stop request while startup is still waiting for the database.",
      supplied:
        "The factory receives parent and a tuned cfg. Name the child probe and the release function cancel. Use pool and err. The next stage handles the probe.",
      concepts: names("size", "deadline", "open"),
      task: "Preserve the supplied sizing. Give all remaining startup work one five-second budget that respects earlier cancellation. Return a wrapped construction failure.",
      reference: code("deadline", "open"),
    },
    {
      incident:
        "A password rotation leaves rejected pools behind. A second patch causes successful starts to return unusable handles.",
      supplied:
        "The factory already has pool and probe. Bind the check result to probeErr. The service owner receives parent, localDev and localURL. Its supplied factory is openPool and its blocking runner is serve.",
      concepts: names("ping", "handoff", "lifetime"),
      task: "Finish the factory and write the owner body. Preserve the underlying check failure, reject unusable handles and keep a healthy pool available until serving returns.",
      reference: code("ping", "handoff") + "\n\n" + code("lifetime"),
    },
  ],
  boss: {
    incident:
      "After a rolling restart, the database container stays green while player logins fail. The prototype uses a hardcoded address, creates a fresh pool without a ceiling and defers its closure inside the factory. Repair startup without changing request handlers.",
    files: ["compose.yaml", "internal/store/pool.go", "internal/store/run.go"],
    criteria: [
      {
        check:
          "Probe PostgreSQL 17 over loopback TCP with the two-second client and three-second outer limits.",
        evidence:
          "Supply the Compose fragment and the fixture’s accepting-server result.",
        coveredBy: names("ready"),
      },
      {
        check:
          "Allow local fallback only in development. Reject missing and malformed production settings without echoing them.",
        evidence:
          "Show the fixture outcomes for local fallback, empty production and malformed input.",
        coveredBy: names("dsn", "parse"),
      },
      {
        check:
          "Reserve 12 of 60 slots across six concurrent pools. Use no warm minimum.",
        evidence:
          "Show the effective ceiling of eight and minimum of zero in the configuration check.",
        coveredBy: names("size", "open"),
      },
      {
        check:
          "Use one five-second child budget, honor an earlier parent deadline and authenticate before returning success.",
        evidence:
          "Include an earlier-cancellation result and a rejected-credentials result despite a green server probe.",
        coveredBy: names("ready", "deadline", "open", "ping"),
      },
      {
        check:
          "Release failed pools, preserve probe errors and close healthy pools only after the blocking runner returns.",
        evidence:
          "Identify the failed path cleanup in code. Show successful use followed by owner cleanup. Redact secrets.",
        coveredBy: names("handoff", "lifetime"),
      },
    ],
  },
};
