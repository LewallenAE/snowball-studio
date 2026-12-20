# Snowball Studio · Technical review 

## 1. Curriculum schema 

[Source](src/content/types.ts) · [Unit data](src/content/tracks/idle-startup.ts) · [Test harness](fixtures/idle-startup/README.md) 

```ts
export type TrackName =
  | "Go Core & Concurrency"
  | "Go Backend & PostgreSQL (idle-engine)"
  | "Python DSA Mechanics"
  | "Applied AI Research (caisson)"
  | "Go Platform & Distributed Infra";

export interface SemanticClause {
  clause: string;
  construct: string;
  consequence: string;
}
export interface Concept {
  id: string;
  concept_name: string;
  requires: string[];
  example: string;
  clauses: [SemanticClause, ...SemanticClause[]];
  failure: string;
  interview: string;
  explain: string;
  rubric: [string, string];
}
export interface Ticket {
  incident: string;
  supplied: string;
  concepts: string[];
  task: string;
  reference: string;
}
export type Queue = [Ticket, Ticket, Ticket, Ticket, Ticket];
export interface Criterion {
  check: string;
  evidence: string;
  coveredBy: string[];
}
export interface BossTicket {
  incident: string;
  files: string[];
  criteria: Criterion[];
}
export interface Unit {
  id: string;
  title: string;
  baseline: string;
  concepts: Concept[];
  queue: Queue;
  boss: BossTicket;
}
export interface Track {
  id: 1 | 2 | 3 | 4 | 5;
  title: TrackName;
  units: Unit[];
}
export type Submission =
  | { mode: "explain"; concept: string; answer: string }
  | { mode: "boss"; code: string; output: string };
``` 

## 2. Go Backend & PostgreSQL · idle-engine 

### Unit 1 · Bring the player store online safely 

Assume basic Go control flow, package imports and error returns. Each exercise supplies its surrounding files. The store factory receives parent (context.Context), localDev (bool) and localURL (string), returning a pool pointer and an error. The fixture supplies context, errors, fmt, os, time and pgx/v5/pgxpool imports, pinned dependencies and a blocking serve function. Only the displayed fragments are assessed. 

Open /review on the branch build. Lock in concepts in dependency order. Compare your implementation with each reference to advance the five-ticket queue. Review progress stays in memory. AI grading requires owner sign-in and a configured Anthropic key. 

### 1. Storage import boundary 

**Requires** · Unit baseline 

```bash
mkdir -p cmd/raven internal/store
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `mkdir -p` | POSIX directory creation with parent creation | Makes a fresh checkout usable and tolerates a second run. A regular file occupying either path still fails the build. |
| `cmd/raven` | Go executable layout convention | Keeps process startup separate from storage behavior. A directory alone does not produce an executable. |
| `internal/store` | Go internal package import restriction | Go restricts imports to the tree rooted above internal. Moving it under cmd/raven would prevent a sibling worker from importing it. |

> **Production Failure Mode**  
> A worker added beside the API cannot import storage because the internal boundary was placed under the API command. 

**Interview One-Liner**  
I place shared storage under the repository root’s internal directory so both commands can use it while external consumers cannot depend on it. 

**Explain It Out Loud**  
Why does the location of the private directory decide whether a second command can import storage? 

<details><summary>Grading rubric</summary>

- Identify the parent of internal as the visibility root.
- Distinguish compiler-enforced import visibility from the command-directory convention.

</details> 

### 2. Canonical module identity 

**Requires** · Storage import boundary 

```bash
go mod init example.com/idle-engine
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `go mod init` | Go module manifest initialization | Writes go.mod in the current directory. Running it inside storage creates an unintended nested module. |
| `example.com/idle-engine` | Module path prefix | Local packages use this prefix, including example.com/idle-engine/internal/store. An inconsistent prefix can trigger remote dependency resolution. |

> **Production Failure Mode**  
> An accidental second manifest causes root-level package discovery to skip the store. Repeating initialization in the same directory also fails. 

**Interview One-Liner**  
The module path defines import identity. I initialize it once at the root and commit the manifest. 

**Explain It Out Loud**  
Why can a root build overlook a package even though its files are present? 

<details><summary>Grading rubric</summary>

- Describe nested module boundaries.
- Explain why initialization runs only once.

</details> 

### 3. TCP server readiness 

**Requires** · Unit baseline 

```yaml
image: postgres:17
healthcheck:
  test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-t", "2"]
  interval: 3s
  timeout: 3s
  retries: 5
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `postgres:17` | Docker image major-version tag | Keeps the development server on major 17. This tag does not pin an immutable patch or digest. |
| `["CMD", "pg_isready", …]` | Compose exec-form health probe | Runs the PostgreSQL status client directly inside the database container. Exit zero means accepting connections, even if application credentials are wrong. |
| `-h 127.0.0.1 -p 5432` | PostgreSQL TCP host and port options | Forces a TCP probe instead of a local socket. Loopback tests the database container, not DNS or routing from the API container. |
| `-t 2` | Client connection wait in seconds | Returns control before the outer three-second cap so the client can report no response. |
| `interval: 3s · timeout: 3s · retries: 5` | Compose health-state policy | Limits individual probe duration and tolerates transient failures. It neither restarts the API nor bounds its connection attempts. |

> **Production Failure Mode**  
> Compose reports healthy while the API uses a revoked password. A status probe cannot prove application authentication. 

**Interview One-Liner**  
I use a local TCP probe for server readiness and a separate authenticated check from the service for application readiness. 

**Explain It Out Loud**  
A healthy database container and a failing API can coexist. Give two reasons. 

<details><summary>Grading rubric</summary>

- Explain what a successful TCP status check proves.
- Identify an authentication failure and a separate network-path failure it misses.

</details> 

### 4. Development-only connection fallback 

**Requires** · Unit baseline 

```go
dsn := os.Getenv("DATABASE_URL")
if dsn == "" && localDev {
    dsn = localURL
}
if dsn == "" {
    return nil, errors.New("database configuration missing")
}
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `os.Getenv("DATABASE_URL")` | Go process environment lookup | Unset and explicitly empty both yield an empty string. Passing it to the driver can activate implicit connection defaults. |
| `dsn == "" && localDev` | Explicit development policy guard | Only a caller that opted into local development may use the supplied local address. A production typo cannot silently redirect writes. |
| `return nil, errors.New("database configuration missing")` | Non-secret configuration rejection | Rejects an empty fallback too. Logging the original connection string could expose a password. |

> **Production Failure Mode**  
> An empty production setting silently selects an unexpected database through driver defaults. The service appears healthy against the wrong data. 

**Interview One-Liner**  
I allow a development fallback only behind an explicit switch and fail before parsing when neither source provides a value. 

**Explain It Out Loud**  
Why reject an empty production setting before invoking the driver? 

<details><summary>Grading rubric</summary>

- Describe the risk of implicit driver defaults.
- Explain both the explicit development guard and the final empty check.

</details> 

### 5. Validated pool configuration 

**Requires** · Development-only connection fallback 

```go
cfg, err := pgxpool.ParseConfig(dsn)
if err != nil {
    return nil, errors.New("invalid database configuration")
}
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `pgxpool.ParseConfig(dsn)` | pgx/v5 package function returning (*pgxpool.Config, error) | Constructs a driver-initialized configuration including defaults. A hand-built zero configuration can panic when passed to the configured constructor. |
| `if err != nil` | Parse failure branch | Stops before dereferencing an invalid configuration. Parsing cannot verify passwords or reachability. |
| `errors.New("invalid database configuration")` | Sanitized boundary error | Avoids echoing malformed credential text. The deliberate tradeoff is loss of the driver’s error chain here. |

> **Production Failure Mode**  
> An invalid port triggers a parse error. Ignoring it changes an actionable configuration failure into a startup panic. 

**Interview One-Liner**  
Parsing gives me initialized driver settings to tune before opening the pool. It does not prove a connection can be established. 

**Explain It Out Loud**  
What does parsing establish, and why avoid returning the raw parse error? 

<details><summary>Grading rubric</summary>

- Separate syntactic validation from authentication.
- Explain why a malformed connection string can expose credentials.

</details> 

### 6. Replica-aware connection ceiling 

**Requires** · Validated pool configuration 

```go
cfg.MaxConns = 8
cfg.MinConns = 0
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `cfg.MaxConns = 8` | pgxpool.Config int32 per-pool upper bound | From 60 available slots reserve 12 for other users. Six simultaneous pools including rollout overlap can each use at most floor((60 − 12) / 6) = 8. |
| `cfg.MinConns = 0` | pgxpool.Config int32 minimum pool population | Overrides any configured warm minimum. Avoids a permanent idle floor but allows cold acquisition latency. |

> **Production Failure Mode**  
> Sizing for four steady replicas gives 12 each. During a six-replica rollout the service could request 72 slots against its budget of 48. 

**Interview One-Liner**  
I budget the peak number of pools, including rollout overlap. A ceiling is a safety bound, not a throughput target. 

**Explain It Out Loud**  
Why is a cap of twelve unsafe when four replicas expand to six during rollout? 

<details><summary>Grading rubric</summary>

- Compute 48 usable slots and eight per pool.
- Explain that the ceiling applies per pool and zero minimum permits cold starts.

</details> 

### 7. Shared startup deadline 

**Requires** · Replica-aware connection ceiling 

```go
probe, cancel := context.WithTimeout(parent, 5*time.Second)
defer cancel()
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `context.WithTimeout(parent, 5*time.Second)` | Go context constructor returning (context.Context, context.CancelFunc) | Derives one budget shared by construction and probing. A caller with two seconds remaining still has only two seconds. |
| `defer cancel()` | Deferred context.CancelFunc invocation | Releases timer and parent references when startup returns early. It does not close the pool or forcibly interrupt arbitrary work. |

> **Production Failure Mode**  
> Giving each stage a fresh five-second timer can exceed the readiness budget. Starting from a background context also ignores shutdown. 

**Interview One-Liner**  
I pass one derived context through both operations and cancel it on every return. The deadline bounds cooperative operations, not arbitrary cleanup. 

**Explain It Out Loud**  
Why might a five-second timeout expire after two seconds, and what does cancellation release? 

<details><summary>Grading rubric</summary>

- Explain inheritance of the earlier deadline.
- Separate timer cleanup from pool closure.

</details> 

### 8. Configured pool construction 

**Requires** · Shared startup deadline 

```go
pool, err := pgxpool.NewWithConfig(probe, cfg)
if err != nil {
    return nil, fmt.Errorf("construct pool: %w", err)
}
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `pgxpool.NewWithConfig(probe, cfg)` | pgx/v5 constructor returning (*pgxpool.Pool, error) | Consumes the tuned, parsed configuration. Calling a string-based constructor here would discard in-memory sizing changes. |
| `fmt.Errorf("construct pool: %w", err)` | Go wrapped initialization error | Preserves the cause for internal inspection. The caller must redact driver errors at the logging boundary. |

> **Production Failure Mode**  
> A valid configuration and an unreachable server can still produce a pool handle. Advertising readiness at this point admits traffic too early. 

**Interview One-Liner**  
Construction creates a managed pool from the tuned config. I require an authenticated round trip before handing it to the service. 

**Explain It Out Loud**  
Why can startup return a pool handle while the database is unreachable? 

<details><summary>Grading rubric</summary>

- Distinguish resource construction from an authenticated operation.
- Explain how re-parsing the original address loses the assigned cap.

</details> 

### 9. Authenticated startup probe 

**Requires** · Configured pool construction 

```go
probeErr := pool.Ping(probe)
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `pool.Ping(probe)` | (*pgxpool.Pool).Ping(context.Context) error | Acquires a connection, checks it and releases the acquisition. A wrong password or unreachable host can surface here despite a successful constructor. |
| `probeErr` | Go error from an application-path check | The next branch must handle this error before publishing readiness. Success does not verify migrations, table privileges or future health. |

> **Production Failure Mode**  
> A revoked password passes the container check. The first player login becomes the first authenticated connection attempt. 

**Interview One-Liner**  
I probe through the actual application pool before accepting traffic. This proves connectivity at that moment, not schema compatibility. 

**Explain It Out Loud**  
What can still fail after this probe succeeds? 

<details><summary>Grading rubric</summary>

- Explain authenticated acquisition and release.
- Name a missing privilege or missing migration as a separate concern.

</details> 

### 10. Pool ownership transfer 

**Requires** · Authenticated startup probe 

```go
if probeErr != nil {
    pool.Close()
    return nil, fmt.Errorf("probe database: %w", probeErr)
}
return pool, nil
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `pool.Close()` | Blocking (*pgxpool.Pool).Close method | Releases the rejected pool before returning. Close waits for borrowed connections, so it is not itself bounded by the probe context. |
| `fmt.Errorf("probe database: %w", probeErr)` | Wrapped connectivity failure | Preserves cancellation and timeout identity for the caller. Never forward raw driver details to a public endpoint. |
| `return pool, nil` | Factory-to-caller resource handoff | Leaves a successful pool open. Unconditional deferred closure inside the factory would invalidate the handle before its first use. |

> **Production Failure Mode**  
> Repeated failed startup attempts retain unused pools. An overcorrection that defers closure in the factory instead shuts down every successful pool. 

**Interview One-Liner**  
The factory owns the pool until the probe passes. It closes on rejection and transfers ownership only on success. 

**Explain It Out Loud**  
Where does the close belong on each path, and why can cleanup outlive the deadline? 

<details><summary>Grading rubric</summary>

- Identify factory ownership on failure and caller ownership on success.
- Explain why an unconditional factory defer closes a successful result and why checked-out connections can delay closure.

</details> 

### 11. Service-lifetime cleanup 

**Requires** · Pool ownership transfer 

```go
pool, err := openPool(parent, localDev, localURL)
if err != nil {
    return err
}
defer pool.Close()
return serve(parent, pool)
``` 

| Token / Clause | Exact Type / Construct | Engineering Purpose & What Breaks Without It |
|---|---|---|
| `defer pool.Close()` | Deferred method call in the service owner | Register only after construction succeeds. It runs when the service function returns, including on an ordinary serving error. |
| `serve(parent, pool)` | Provided blocking service function with shutdown contract | Uses the long-lived parent instead of the expired probe context. The function must stop borrowers and return their connections before returning. |

> **Production Failure Mode**  
> A service that retains the short startup context immediately cancels normal requests. A direct process exit inside the owner skips deferred cleanup. 

**Interview One-Liner**  
The service owner keeps the pool alive while serving and closes after borrowers drain. The startup deadline never becomes the request lifetime. 

**Explain It Out Loud**  
Why should the service function return normally instead of exiting the process? 

<details><summary>Grading rubric</summary>

- Explain when the deferred close runs.
- Identify the long-lived context and the requirement to drain borrowers.

</details> 

## 3. Five-ticket queue 

### Ticket 1 

A second command needs the same store, but the prototype put the store inside the first command’s private tree. 

**Storage import boundary · Canonical module identity** 

Fresh repository root. The canonical project path is example.com/idle-engine. The command is raven and the shared package is store. 

Write the two bootstrap commands. The first must tolerate pre-existing directories. The second runs once at the root. 

<details><summary>Worked reference</summary>

```
mkdir -p cmd/raven internal/store
go mod init example.com/idle-engine
```

</details> 

### Ticket 2 

The container dashboard turns green during an outage. Meanwhile a missing production setting silently redirects the service. 

**TCP server readiness · Development-only connection fallback** 

The database service and factory shells are supplied. The environment setting is DATABASE_URL. The development switch and fallback are localDev and localURL. Use dsn as the result. 

Supply the database service fragment for major 17 over loopback port 5432. Allow two seconds for the client, three for the outer check, three between checks and five failures. Then implement the factory’s configuration policy. Reject a missing production value. 

<details><summary>Worked reference</summary>

```
image: postgres:17
healthcheck:
  test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-t", "2"]
  interval: 3s
  timeout: 3s
  retries: 5

dsn := os.Getenv("DATABASE_URL")
if dsn == "" && localDev {
    dsn = localURL
}
if dsn == "" {
    return nil, errors.New("database configuration missing")
}
```

</details> 

### Ticket 3 

Two replacement processes start before the old fleet drains. The database begins refusing new sessions. 

**Validated pool configuration · Replica-aware connection ceiling** 

The factory already resolved dsn. Use cfg and err. There are 80 slots, 20 reserved and five simultaneous pools at peak. 

Reject malformed settings without exposing credentials. Set the largest safe per-pool ceiling and remove the warm minimum. 

<details><summary>Worked reference</summary>

```
cfg, err := pgxpool.ParseConfig(dsn)
if err != nil {
    return nil, errors.New("invalid database configuration")
}
cfg.MaxConns = 12
cfg.MinConns = 0
```

</details> 

### Ticket 4 

A deployment receives a stop request while startup is still waiting for the database. 

**Replica-aware connection ceiling · Shared startup deadline · Configured pool construction** 

The factory receives parent and a tuned cfg. Name the child probe and the release function cancel. Use pool and err. The next stage handles the probe. 

Preserve the supplied sizing. Give all remaining startup work one five-second budget that respects earlier cancellation. Return a wrapped construction failure. 

<details><summary>Worked reference</summary>

```
probe, cancel := context.WithTimeout(parent, 5*time.Second)
defer cancel()
pool, err := pgxpool.NewWithConfig(probe, cfg)
if err != nil {
    return nil, fmt.Errorf("construct pool: %w", err)
}
```

</details> 

### Ticket 5 

A password rotation leaves rejected pools behind. A second patch causes successful starts to return unusable handles. 

**Authenticated startup probe · Pool ownership transfer · Service-lifetime cleanup** 

The factory already has pool and probe. Bind the check result to probeErr. The service owner receives parent, localDev and localURL. Its supplied factory is openPool and its blocking runner is serve. 

Finish the factory and write the owner body. Preserve the underlying check failure, reject unusable handles and keep a healthy pool available until serving returns. 

<details><summary>Worked reference</summary>

```
probeErr := pool.Ping(probe)
if probeErr != nil {
    pool.Close()
    return nil, fmt.Errorf("probe database: %w", probeErr)
}
return pool, nil

pool, err := openPool(parent, localDev, localURL)
if err != nil {
    return err
}
defer pool.Close()
return serve(parent, pool)
```

</details> 

## 4. Boss ticket · Player store unavailable 

After a rolling restart, the database container stays green while player logins fail. The prototype uses a hardcoded address, creates a fresh pool without a ceiling and defers its closure inside the factory. Repair startup without changing request handlers. 

- `compose.yaml`
- `internal/store/pool.go`
- `internal/store/run.go` 

[Supplied scaffold and tests](fixtures/idle-startup/README.md). Submit IDE Code and Terminal / Test Output separately. Remove credentials before submission. 

| Acceptance check | Required evidence | Taught by |
|---|---|---|
| Probe PostgreSQL 17 over loopback TCP with the two-second client and three-second outer limits. | Supply the Compose fragment and the fixture’s accepting-server result. | TCP server readiness |
| Allow local fallback only in development. Reject missing and malformed production settings without echoing them. | Show the fixture outcomes for local fallback, empty production and malformed input. | Development-only connection fallback, Validated pool configuration |
| Reserve 12 of 60 slots across six concurrent pools. Use no warm minimum. | Show the effective ceiling of eight and minimum of zero in the configuration check. | Replica-aware connection ceiling, Configured pool construction |
| Use one five-second child budget, honor an earlier parent deadline and authenticate before returning success. | Include an earlier-cancellation result and a rejected-credentials result despite a green server probe. | TCP server readiness, Shared startup deadline, Configured pool construction, Authenticated startup probe |
| Release failed pools, preserve probe errors and close healthy pools only after the blocking runner returns. | Identify the failed path cleanup in code. Show successful use followed by owner cleanup. Redact secrets. | Pool ownership transfer, Service-lifetime cleanup |
