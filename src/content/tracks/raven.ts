import { rewardBuildFixture } from "../reward-test";
import { sprintTeamWorkflow } from "../team-workflow";
import { lesson as l, unit } from "../build";
import backend from "./backend";
const [setup, startup, crud, http] = backend;
const check = (criterion: string, ...lessons: string[]) => ({
  criterion,
  lessons,
});
const pick = (id: string, deps: string[]) => {
  const card = [setup, startup, crud, http]
    .flatMap((u) => u.chunks)
    .find((c) => c.id === id);
  if (!card) throw Error("Unknown Raven reference " + id);
  // Keep progress on the original syntax card. Only its sprint order is different.
  return { ...card, requires: deps };
};

export default [
  unit(
    "01 · Boot a runnable Go repo",
    [
      pick("dirs", []),
      pick("tree", ["dirs"]),
      pick("mod", ["tree"]),
      l(
        "riMain",
        "Run a Go entry point",
        "mod",
        'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("@0")\n}',
        "Write a runnable main package that prints @0.",
        "engine ready|forge ready|mine ready",
        "Run the worked example with go run ./cmd/server from the module directory.",
        "package main~Executable package~Marks a program|func main()~Entry point~Starts the command|fmt.Println~Output~Prints a line",
        "A library package is not an executable entry point.",
      ),
    ],
    "Build ticket: start one repository. The worked main example is complete; run it with go run ./cmd/server from the module root.",
    check(
      "Initialize the Go module and add cmd/server/main.go as the entry point.",
      "mod",
      "riMain",
    ),
    check(
      "From the module root, run go run ./cmd/server and show that it prints one engine-ready line. The exact wording is up to you.",
      "riMain",
    ),
  ),
  unit(
    "02 · Calculate offline rewards",
    [
      l(
        "riReward",
        "Clamp and calculate a reward",
        "riMain",
        "func @0(elapsedMinutes int64) int64 {\n    if elapsedMinutes <= 0 { return 0 }\n    if elapsedMinutes > @1 { elapsedMinutes = @1 }\n    return elapsedMinutes * @2\n}",
        "Write @0: return nothing for nonpositive minutes, cap minutes at @1, and award @2 per minute.",
        "Credits,60,3|tokens,60,4|points,20,3",
        "The caller supplies elapsed minutes. That keeps the function independent of time.Now and repeatable in tests.",
        "elapsedMinutes <= 0~Lower bound~Prevents negative rewards|elapsedMinutes > 60~Upper bound~Caps eligible idle minutes|elapsedMinutes * 3~Award formula~Converts minutes to credits",
        "Without a cap, a long absence can trigger an oversized payout.",
      ),
      l(
        "riTest",
        "Assert reward boundaries",
        "riReward",
        'import "testing"\n\nfunc Test@0(t *testing.T) {\n    if got := Credits(@1); got != @2 {\n        t.Fatalf("got %d: want %d"\x2c got\x2c @2)\n    }\n}',
        rewardBuildFixture +
          " Test the supplied credits function: name the test @0, pass @1 elapsed minutes, and assert @2 gold.",
        "AtCap,60,180|BelowZero,-1,0|AboveCap,75,180",
        "Use internal/reward/reward_test.go in package reward and run go test ./... from the module root. The Build Ticket and new drills use the same Unit 02 reward rule.",
        "testing.T~Test context~Reports assertion failures|t.Fatalf~Fatal assertion~Stops the failing test",
        "A happy-path test never proves the lower bound or the cap.",
      ),
    ],
    "Build ticket: offline reward is a pure function. Use the sample test shape from this unit.",
    check(
      "Write a pure reward function that awards 3 gold per minute, caps eligible time at 60 minutes, and returns zero for nonpositive input.",
      "riReward",
    ),
    check(
      "Reuse the unit’s test assertion for -1 → 0, 0 → 0, 4 → 12, and 75 → 180. Show go test ./... passing. Separate tests, subtests, or a table are all fine.",
      "riTest",
    ),
  ),
  unit(
    "03 · Persist a player in Postgres",
    [
      pick("driver", ["mod"]),
      pick("compose", ["driver"]),
      pick("password", ["compose"]),
      pick("ports", ["password"]),
      pick("health", ["ports"]),
      pick("startDB", ["health"]),
      l(
        "riPool",
        "Open and probe one local pool",
        "startDB riMain",
        "func OpenPool(ctx context.Context\x2c url string) (*pgxpool.Pool\x2c error) {\n    pool\x2c err := pgxpool.New(ctx\x2c url)\n    if err != nil { return nil\x2c err }\n    probe\x2c cancel := context.WithTimeout(ctx\x2c @0*time.Second)\n    defer cancel()\n    if err := pool.Ping(probe); err != nil { pool.Close(); return nil\x2c err }\n    return pool\x2c nil\n}",
        "With context, time and pgxpool imported, construct the pool with the caller context and give only the readiness ping @0 seconds. Close on failed ping.",
        "3|5|4",
        "In cmd/dbprobe or cmd/server, pass DATABASE_URL to db.OpenPool. Never read config or apply schema here. The caller closes a successfully returned pool on exit.",
        "context.WithTimeout~Startup deadline~Bounds only the readiness ping|pool.Ping~Connection probe~Proves the server accepts a connection|pool.Close()~Cleanup~Releases the pool on failure",
        "Construction is not evidence the database is reachable.",
      ),
      l(
        "riPlayerSchema",
        "Define a player record",
        "startDB",
        "CREATE TABLE @0 (id bigint PRIMARY KEY\x2c gold bigint NOT NULL CHECK (gold >= 0));",
        "Create @0 with a bigint primary key and required nonnegative gold.",
        "players|heroes|miners",
        "Use the worked table name players for the build. Other names in practice are separate fixtures. Apply the migration before running the Go insert and scan.",
        "PRIMARY KEY~Identity~Uniquely selects each player|CHECK (gold >= 0)~Invariant~Rejects negative stored gold",
        "An in-memory check alone does not protect other DB writers.",
      ),
      l(
        "riPlayerLoad",
        "Insert and read with bound parameters",
        "riPool riPlayerSchema",
        '_\x2c err := pool.Exec(ctx\x2c "INSERT INTO @0 (id\x2c gold) VALUES ($1\x2c $2)"\x2c id\x2c initial)\nif err != nil { return 0\x2c err }\nvar gold int64\nerr = pool.QueryRow(ctx\x2c "SELECT gold FROM @0 WHERE id = $1"\x2c id).Scan(&gold)\nreturn gold\x2c err',
        "Assume the named table already exists with bigint id and gold, and pool, ctx, id and initial are supplied. Inside a function returning int64 and error, insert id and initial into @0, then query the stored gold and return it with the read error. This is the body of store.InsertAndRead, not startup or handler logic.",
        "players|heroes|miners",
        "In internal/store/player.go, keep the fixed table name separate from caller-provided values. User values are passed as positional parameters; Scan writes through a pointer.",
        "$1~First parameter~Binds an id without string interpolation|Scan(&gold)~Result decode~Writes into a typed destination",
        "Returning the requested value instead of reading it back does not verify persistence.",
      ),
    ],
    "Build ticket: local database storage. Use a fixed test ID and an empty local database to verify the first insert. Your published host port can differ from the example as long as DATABASE_URL targets it. Any finite Ping deadline is acceptable. An earlier failed attempt does not invalidate a successful retry.",
    check(
      "Start local Postgres with the environment-supplied password and apply migrations/001_players.sql. Show the healthy service and successful migration without sharing credentials.",
      "startDB",
      "riPlayerSchema",
    ),
    check(
      "Use the pool helper with a bounded Ping and the store’s parameterized insert and read. Run go run ./cmd/dbprobe and show that the printed balance matches the fixture you inserted.",
      "riPool",
      "riPlayerLoad",
    ),
  ),
  unit(
    "04 · Credit a claim exactly once",
    [
      l(
        "riLedger",
        "Give each claim a durable identity",
        "riPlayerSchema",
        "CREATE TABLE @0 (player_id bigint REFERENCES players(id)\x2c request_key text\x2c award bigint NOT NULL\x2c PRIMARY KEY (player_id\x2c request_key));",
        "Assume players already exists with bigint id. Create @0 with a player foreign key, a request key, a required award, and a composite primary key.",
        "claims|receipts|credits",
        "Use claims in the build after applying the players migration; other names are separate practice fixtures. In this sprint a request key represents one logical claim for one player. A replay never changes the original award.",
        "REFERENCES players(id)~Parent check~Prevents orphaned claims|PRIMARY KEY (player_id, request_key)~Deduplication boundary~Protects canonically scoped keys",
        "An in-memory set forgets requests on restart.",
      ),
      l(
        "riTx",
        "Begin, commit and clean up a transaction",
        "riPool",
        "tx\x2c err := pool.Begin(@0)\nif err != nil { return err }\ndefer tx.Rollback(@0)\n// claim work goes here\nreturn tx.Commit(@0)",
        "Inside store.Grant, which returns error, begin a transaction using @0, guard it, defer rollback and return the commit result.",
        "ctx|requestCtx|workCtx",
        "Use tx for every statement in the operation. An error before commit leaves deferred rollback to undo partial writes.",
        "pool.Begin~Transaction boundary~Reserves one connection|defer tx.Rollback~Cleanup~Undoes an uncommitted transaction|tx.Commit~Durability~Returns any commit error",
        "A write made through pool instead of tx is outside this atomic operation.",
      ),
      l(
        "riAtomic",
        "Deduplicate before incrementing gold",
        "riLedger riTx riReward",
        'tag\x2c err := tx.Exec(ctx\x2c "INSERT INTO @0 (player_id\x2c request_key\x2c award) VALUES ($1\x2c $2\x2c $3) ON CONFLICT (player_id\x2c request_key) DO NOTHING"\x2c id\x2c key\x2c award)\nif err != nil { return err }\nif tag.RowsAffected() == 0 { return nil }\n_\x2c err = tx.Exec(ctx\x2c "UPDATE players SET gold = gold + $1 WHERE id = $2"\x2c award\x2c id)\nif err != nil { return err }\nreturn tx.Commit(ctx)',
        "With players and the named ledger already migrated, and ctx, tx, id, key and award supplied, inside the transaction skeleton with rollback deferred, insert into @0; skip duplicate credit; otherwise increment player gold and commit.",
        "claims|receipts|credits",
        "A replay is a no-op; deferred rollback ends that path without writes. PostgreSQL arbitrates a competing insert on the same key.",
        "ON CONFLICT~Conflict handling~Avoids aborting the transaction for the expected duplicate|tag.RowsAffected()~Branch condition~Only the winning insert may credit|gold + $1~Atomic update~Adds to the stored value rather than overwriting it",
        "Crediting before the uniqueness check pays retries twice.",
      ),
      l(
        "riReplayTest",
        "Verify replay against stored gold",
        "riAtomic riTest riPlayerLoad",
        'if err := Grant(ctx\x2c pool\x2c id\x2c "@0"\x2c 12); err != nil { t.Fatal(err) }\nif err := Grant(ctx\x2c pool\x2c id\x2c "@0"\x2c 12); err != nil { t.Fatal(err) }\nvar got int64\nif err := pool.QueryRow(ctx\x2c "SELECT gold FROM players WHERE id = $1"\x2c id).Scan(&got); err != nil { t.Fatal(err) }\nif got != 12 { t.Fatalf("want 12 gold: got %d"\x2c got) }',
        "For a freshly seeded player with zero gold in a Go test, call Grant with the same pool and key twice, using key @0 and check for exactly 12 gold in the DB.",
        "first-grant|run-2|replay-key",
        "Use a new isolated fixture for each test. Call Grant(ctx, pool, id, key, award) directly from package store. The final query observes stored state, not an HTTP response.",
        "Grant(ctx, pool, id~Claim invocation~Replays the exact same scoped operation|got != 12~Observed result~Distinguishes one write from zero or two",
        "A passing response alone does not prove the balance changed once.",
      ),
    ],
    {
      incident:
        "Build ticket: compose the reward, ledger and transaction into one storage function. The examples supply the exact transaction paths and replay test shape.",
      interviewFollowUp: {
        question:
          "Where do all four ACID properties show up, and what can still happen when the client retries?",
        answer:
          "The ledger and gold commit atomically; the composite primary key, foreign key and nonnegative gold check protect valid state, while the unique index and winning-insert guard isolate competing retries and allow only one committed credit per pair. With default synchronous_commit and fsync, commit flushes WAL to durable storage; I use a persistent volume so it survives container replacement. That is ACID consistency, not CAP consistency, and it does not mean the request only ran once.",
      },
    },
    check(
      "Apply the claims migration. In one transaction, insert a receipt keyed by player and request, then increment the balance only if that insert wins.",
      "riLedger",
      "riAtomic",
    ),
    check(
      "Run the worked replay test against local Postgres: seed a player at zero, send the same request key twice for a 12-gold award, and assert that stored gold is 12. A second key or a clock-based claim is not required.",
      "riReplayTest",
    ),
  ),
  unit(
    "05 · Expose one claim endpoint and prove it",
    [
      l(
        "riRoute",
        "Serve a method-specific HTTP route",
        "riMain riAtomic",
        'func NewClaimMux(claimHandler http.HandlerFunc) *http.ServeMux {\n    mux := http.NewServeMux()\n    mux.HandleFunc("POST /@0/{id}", claimHandler)\n    return mux\n}',
        "Define NewClaimMux to register POST /@0/{id} and return the mux.",
        "claims|grants|awards",
        "Go 1.22+: put NewClaimMux at package scope in package httpapi. The next card defines the handler and provides cmd/server wiring and timeouts. httptest uses the same mux without a listener.",
        "http.NewServeMux()~Router~Dispatches matching requests|HandleFunc~Route binding~Makes id available to PathValue",
        "Testing a separately wired mux can miss a typo in the route the real server uses.",
      ),
      l(
        "riHandle",
        "Validate, bound and apply a claim",
        "riRoute riReward",
        'func NewClaimHandler(apply func(context.Context, int64, string) error) http.HandlerFunc {\n    return func(w http.ResponseWriter, r *http.Request) {\n        id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)\n        key := r.Header.Get("@0")\n        if err != nil || id <= 0 || key == "" || len(key) > 128 {\n            http.Error(w, "invalid claim", http.StatusBadRequest)\n            return\n        }\n        ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)\n        defer cancel()\n        if err := apply(ctx, id, key); err != nil {\n            http.Error(w, "claim failed", http.StatusInternalServerError)\n            return\n        }\n        w.WriteHeader(http.StatusNoContent)\n    }\n}',
        "Write NewClaimHandler to accept an apply function, validate the id and @0 header, then call the injected operation with a three-second deadline.",
        "Idempotency-Key|X-Request-ID|X-Claim-ID",
        "Import context, net/http, strconv and time. Keep unit-specific award policy in the injected application callback wired by cmd/server, never in the handler. The callback calls store.Grant with the pool.",
        "apply~Function dependency~Uses Postgres in main and a recording fake in the test|r.PathValue~Path extraction~Gets the route parameter from the mux|context.WithTimeout~Work deadline~Bounds database work",
        "Returning raw errors leaks database detail. Hardwiring the database into validation makes it harder to test rejected requests in isolation.",
      ),
      l(
        "riSmoke",
        "Smoke-test the same request twice",
        "riHandle riReplayTest",
        'curl -i -X POST -H "Idempotency-Key: @0" http://127.0.0.1:8080/claims/@1\ncurl -i -X POST -H "Idempotency-Key: @0" http://127.0.0.1:8080/claims/@1',
        "Send the same POST with key @0 twice to player @1 and inspect both status lines.",
        "smoke-1,1|smoke-2,2|smoke-3,3",
        "Use a seeded player and verify gold with the DB read from the prior unit; both status lines alone are insufficient.",
        "curl -i~Status visibility~Shows the HTTP response headers|-H~Request header~Supplies the same idempotency key both times",
        "Two different keys test separate claims, not replay.",
      ),
      l(
        "riHTTPTest",
        "Exercise the real claim router with httptest",
        "riMain riRoute riHandle riReplayTest riSmoke",
        'package httpapi\n\nimport (\n    "context"\n    "net/http"\n    "net/http/httptest"\n    "testing"\n)\n\nfunc TestClaimHTTP(t *testing.T) {\n    calls := 0\n    mux := NewClaimMux(NewClaimHandler(func(ctx context.Context, id int64, key string) error {\n        calls++\n        if id != 1 || key != "@0" {\n            t.Fatalf("grant got id=%d key=%q", id, key)\n        }\n        if _, ok := ctx.Deadline(); !ok {\n            t.Fatal("grant did not get a deadline")\n        }\n        return nil\n    }))\n\n    send := func(method, path, key string) int {\n        req := httptest.NewRequest(method, path, nil)\n        if key != "" {\n            req.Header.Set("Idempotency-Key", key)\n        }\n        rec := httptest.NewRecorder()\n        mux.ServeHTTP(rec, req)\n        return rec.Code\n    }\n    check := func(label string, got, want int) {\n        t.Helper()\n        if got != want {\n            t.Fatalf("%s: status %d, want %d", label, got, want)\n        }\n    }\n\n    check("bad ID", send("POST", "/claims/nope", "@0"), http.StatusBadRequest)\n    check("missing key", send("POST", "/claims/1", ""), http.StatusBadRequest)\n    check("wrong method", send("GET", "/claims/1", "@0"), http.StatusMethodNotAllowed)\n    if calls != 0 {\n        t.Fatalf("rejected requests called grant %d times", calls)\n    }\n    check("claim", send("POST", "/claims/1", "@0"), http.StatusNoContent)\n    check("replay", send("POST", "/claims/1", "@0"), http.StatusNoContent)\n    if calls != 2 {\n        t.Fatalf("grant calls = %d, want 2 with the same key", calls)\n    }\n}',
        "Create claim_http_test.go from the worked example using @0 as the repeated key. Assert bad ID, missing key and wrong method are rejected without reaching grant. Assert both valid requests pass the same id and key to grant.",
        "claim-1|evening-claim|morning-claim",
        "Save as internal/http/claim_test.go in package httpapi. Use the worked NewClaimHandler and NewClaimMux, not the alternate drills. The store test verifies the award; this test verifies transport behavior. From the module root run go test ./internal/http -run '^TestClaimHTTP$' -count=1. No live server, Docker or database is required for this test; rerun the Unit 04 Postgres replay test and this unit's curl plus stored-gold check for actual deduplication. The two grant calls are expected: HTTP accepts both requests, while the database decides which one writes.",
        "httptest.NewRequest~Server-side request~Supplies a method URL and headers without a listener|httptest.NewRecorder~Response capture~Stores the handler status|mux.ServeHTTP~Real dispatch~Matches the method and fills PathValue before the handler",
        "Calling the handler directly bypasses route matching and won't populate id. Two 204 responses with a fake grant prove HTTP behavior, not exactly-once payout.",
      ),
    ],
    "Build ticket: publish one locally runnable vertical slice. This is a dev fixture, not a game economy or a deployable public API.",
    check(
      "Wire POST /claims/{id} to the claim function. With the local four-minute fixture, show two 204 responses for the same key and confirm that stored gold increased only once.",
      "riRoute",
      "riHandle",
      "riSmoke",
    ),
    check(
      "Show that an invalid player ID and a missing idempotency key each return 400. The router’s httptest assertions or equivalent local HTTP evidence count; a README is not required.",
      "riHandle",
      "riHTTPTest",
    ),
  ),
  unit(
    "06 · Claim elapsed time once under concurrency",
    [
      l(
        "riCursor",
        "Store the last accounted reward minute",
        "riSmoke",
        "ALTER TABLE @0 ADD COLUMN rewarded_through timestamptz NOT NULL DEFAULT date_trunc('minute'\x2c statement_timestamp());",
        "Add the minute-aligned rewarded_through timestamp to @0. Initialize existing and new players from the database clock.",
        "players|heroes|miners",
        "Apply this once after the players migration. This local game accounts in whole clock minutes. For deterministic tests, seed the cursor explicitly instead of trusting the clock default.",
        "timestamptz~Stored instant~Keeps an absolute cutoff|date_trunc~Minute floor~Aligns stored cutoffs to the same minute boundary",
        "Without a durable cursor each request can compute the same interval again; defaulting historical players to now intentionally gives no pre-migration reward.",
      ),
      l(
        "riCreditThrough",
        "Lock the cursor and advance it with the balance",
        "riCursor riTx riReward",
        'func @0(ctx context.Context\x2c tx pgx.Tx\x2c playerID int64\x2c cutoff time.Time) (int64\x2c error) {\n    cutoff = cutoff.Truncate(time.Minute)\n    var previous time.Time\n    err := tx.QueryRow(ctx\x2c "SELECT rewarded_through FROM players WHERE id = $1 FOR NO KEY UPDATE"\x2c playerID).Scan(&previous)\n    if err != nil { return 0\x2c err }\n    if !cutoff.After(previous) { return 0\x2c nil }\n    award := reward.Credits(int64(cutoff.Sub(previous) / time.Minute))\n    _\x2c err = tx.Exec(ctx\x2c "UPDATE players SET gold = gold + $1\x2c rewarded_through = $2 WHERE id = $3"\x2c award\x2c cutoff\x2c playerID)\n    if err != nil { return 0\x2c err }\n    return award\x2c nil\n}',
        "Assume players already has id, gold and rewarded_through. Implement @0 with context, time, pgx and reward.Credits. Lock the player, read its current cursor, refuse stale cutoffs, then update gold and the cursor together. Leave commit to the caller.",
        "creditThroughTx|awardThroughTx|grantThroughTx",
        "Use a trusted server cutoff and default Read Committed isolation. The cap limits payout for the whole elapsed window; the cursor still advances to the full cutoff, so repeated requests cannot drain the discarded backlog. The cursor tracks accounted time, not player activity status.",
        "FOR NO KEY UPDATE~Conflicting row lock~Serializes cursor writers without conflicting with foreign-key key-share checks|cutoff.After(previous)~Monotonic cursor~Ignores already covered time",
        "Reading the cursor before the lock can pay the same minutes twice. FOR UPDATE is stronger than needed and can deadlock if concurrent transactions already hold foreign-key key-share locks.",
      ),
      l(
        "riTimestampRequest",
        "Keep request deduplication and interval protection together",
        "riCreditThrough riAtomic riHandle",
        'func @0(ctx context.Context\x2c pool *pgxpool.Pool\x2c id int64\x2c key string\x2c cutoff time.Time) error {\n    tx\x2c err := pool.Begin(ctx)\n    if err != nil { return err }\n    defer tx.Rollback(ctx)\n    tag\x2c err := tx.Exec(ctx\x2c "INSERT INTO claims (player_id\x2c request_key\x2c award) VALUES ($1\x2c $2\x2c 0) ON CONFLICT (player_id\x2c request_key) DO NOTHING"\x2c id\x2c key)\n    if err != nil { return err }\n    if tag.RowsAffected() == 0 { return nil }\n    award\x2c err := creditThroughTx(ctx\x2c tx\x2c id\x2c cutoff)\n    if err != nil { return err }\n    _\x2c err = tx.Exec(ctx\x2c "UPDATE claims SET award = $1 WHERE player_id = $2 AND request_key = $3"\x2c award\x2c id\x2c key)\n    if err != nil { return err }\n    return tx.Commit(ctx)\n}',
        "Assume the claims schema and worked creditThroughTx helper are already in place. Implement @0. Reserve the request key, credit the unaccounted time, and store the actual award in the same transaction. Use server time, not a client-supplied timestamp.",
        "ClaimElapsed|claimThrough|submitClaim",
        "Use the worked function name ClaimElapsed in later lessons. Replace only the service callback in cmd/server as shown in the separate file block. Keep HTTP validation and router tests unchanged; pass a fixed cutoff directly to ClaimElapsed in the repository test.",
        "ON CONFLICT~Request identity~Replaying one key is a no-op even at a later time|creditThroughTx~Interval identity~New keys cannot re-award accounted minutes|tx.Commit~Atomic durability~Stores the receipt and effect together",
        "Dropping request deduplication would let a retry of the same key at a later time claim a new interval.",
      ),
      l(
        "riRace",
        "Race two distinct claim keys against stored gold",
        "riTimestampRequest riReplayTest",
        'cutoff := time.Date(2026\x2c 1\x2c 1\x2c 0\x2c 4\x2c 0\x2c 0\x2c time.UTC)\nif _\x2c err := pool.Exec(ctx\x2c "INSERT INTO players (id\x2c gold\x2c rewarded_through) VALUES ($1\x2c 0\x2c $2)"\x2c id\x2c cutoff.Add(-4*time.Minute)); err != nil { t.Fatal(err) }\nstart := make(chan struct{})\nresults := make(chan error\x2c 2)\nfor _\x2c key := range []string{"@0"\x2c "@1"} {\n    go func(key string) {\n        <-start\n        results <- ClaimElapsed(ctx\x2c pool\x2c id\x2c key\x2c cutoff)\n    }(key)\n}\nclose(start)\nfor i := 0; i < 2; i++ {\n    if err := <-results; err != nil { t.Fatal(err) }\n}\nassertState := func(wantGold int64\x2c wantCutoff time.Time) {\n    t.Helper()\n    var gold int64\n    var through time.Time\n    if err := pool.QueryRow(ctx\x2c "SELECT gold\x2c rewarded_through FROM players WHERE id = $1"\x2c id).Scan(&gold\x2c &through); err != nil { t.Fatal(err) }\n    if gold != wantGold || !through.Equal(wantCutoff) { t.Fatalf("gold=%d through=%v"\x2c gold\x2c through) }\n}\nassertState(12\x2c cutoff)\nlater := cutoff.Add(5*time.Minute)\nif err := ClaimElapsed(ctx\x2c pool\x2c id\x2c "@0"\x2c later); err != nil { t.Fatal(err) }\nassertState(12\x2c cutoff)\nif err := ClaimElapsed(ctx\x2c pool\x2c id\x2c "new-window"\x2c later); err != nil { t.Fatal(err) }\nassertState(27\x2c later)',
        "Use the worked ClaimElapsed function and migrated players and claims tables. Inside a local Go test, use one zero-gold player seeded exactly four minutes before a fixed UTC minute cutoff. Release two goroutines with distinct keys @0 and @1, join both results, assert one payout and the cursor, then prove replay at a later cutoff is a no-op while a new key earns only the next interval.",
        "race-a,race-b|burst-a,burst-b|pair-a,pair-b",
        "Use a fresh ID, a bounded test context and a pool that can lend at least two connections. The start channel releases both goroutines; the buffered result channel lets each finish even if the test reports the first error.",
        "close(start)~Broadcast release~Makes both calls eligible together|results~Join point~Waits before reading stored state|through.Equal~Instant comparison~Checks monotonic stored progress",
        "Using one repeated key only proves receipt deduplication. It does not prove interval safety under competing requests.",
      ),
    ],
    {
      incident:
        "Build ticket: replace the fixed HTTP reward with a stored minute cursor. The server owns the cutoff; two different request keys must still share one interval.",
      interviewFollowUp: {
        question:
          "Two different keys both got HTTP 204. What proves the interval was credited once, and why doesn’t Read Committed alone guarantee that?",
        answer:
          "A 204 does not prove anything about the award; The race test checks the player row for a balance of 12 and a single cursor advance; to check how the award was split, inspect the two claims receipts for one award of 12 and one of zero. Read Committed uses a new MVCC snapshot per statement, so two plain reads can still see the same cursor; SELECT ... FOR NO KEY UPDATE serializes that read-modify-write. The non-null cursor and nonnegative gold are state constraints, but only the locked transition and atomic receipt, cursor and gold commit preserve the no-overlap invariant (ACID consistency, not CAP).",
      },
    },
    check(
      "Apply the cursor migration and switch the server callback to the elapsed-claim store function. Keep request-key deduplication and take the cutoff from the server.",
      "riCursor",
      "riCreditThrough",
      "riTimestampRequest",
    ),
    check(
      "Run the unit’s race test: seed zero gold and a cursor four minutes before a fixed cutoff; submit two distinct keys concurrently. Both calls succeed, stored gold is 12, and the cursor equals the cutoff.",
      "riRace",
    ),
    check(
      "In the same test, replay an old key at a later cutoff and show that nothing changes. Use a fresh key at a cutoff five minutes later and show that only 15 more gold is credited.",
      "riRace",
    ),
  ),
  unit(
    "07 · Recover a crashed reward worker",
    [
      l(
        "riJobSchema",
        "Persist pending and finished jobs",
        "riRace",
        "CREATE TABLE @0 (\n    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    player_id bigint NOT NULL REFERENCES players(id),\n    through_at timestamptz NOT NULL,\n    done_at timestamptz\n);",
        "With players(id bigint PRIMARY KEY) already present, create @0 with an identity primary key, a required player foreign key, a required absolute reward cutoff, and nullable completion time.",
        "reward_jobs|gold_jobs|credit_jobs",
        "Apply this next to the players schema. Use reward_jobs in the build; alternate names are separate practice fixtures. A NULL done_at means pending; a completed row is kept as evidence.",
        "GENERATED ALWAYS AS IDENTITY~Queue identity~Assigns a stable id for ordering and lookup|through_at~Persisted trusted cutoff~Keeps the same logical request on restart|done_at~Completion marker~Leaves work eligible while NULL",
        "An in-memory job can disappear when the process dies; recalculating the cutoff on retry changes what the job asks to pay.",
      ),
      l(
        "riJobEnqueue",
        "Queue one server-owned cutoff",
        "riJobSchema riPool",
        'func @0(ctx context.Context, pool *pgxpool.Pool, playerID int64, trustedThrough time.Time) (int64, error) {\n    var jobID int64\n    err := pool.QueryRow(ctx,\n        "INSERT INTO reward_jobs (player_id, through_at) VALUES ($1, $2) RETURNING id",\n        playerID, trustedThrough,\n    ).Scan(&jobID)\n    return jobID, err\n}',
        "With the worked reward_jobs migration applied, write @0: insert a player and trusted cutoff into reward_jobs with bound values; scan the generated job ID and return the scan error.",
        "EnqueueReward|scheduleReward|queueReward",
        "Use EnqueueReward for the ticket and import context, time and pgxpool. The caller supplies a cutoff chosen by the server; never trust a cutoff from a request. The deterministic test supplies a fixed trusted cutoff.",
        "INSERT INTO reward_jobs~Durable handoff~Records the job before a worker picks it up|RETURNING id~Database identity~Returns the inserted job id in the same statement|Scan(&jobID)~Read and check~Reports insertion and decode errors",
        "Reporting success before the insert succeeds can leave the client with a job the worker will never see.",
      ),
      l(
        "riJobStep",
        "Credit and acknowledge in one transaction",
        "riJobEnqueue riTx riRace",
        'func @0(ctx context.Context, pool *pgxpool.Pool, beforeCommit func()) (bool, error) {\n    tx, err := pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.ReadCommitted})\n    if err != nil { return false, err }\n    defer tx.Rollback(ctx)\n\n    var jobID, playerID int64\n    var through time.Time\n    err = tx.QueryRow(ctx, "SELECT id, player_id, through_at FROM reward_jobs WHERE done_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED").Scan(&jobID, &playerID, &through)\n    if errors.Is(err, pgx.ErrNoRows) { return false, nil }\n    if err != nil { return false, err }\n\n    if _, err := creditThroughTx(ctx, tx, playerID, through); err != nil { return false, err }\n    if _, err := tx.Exec(ctx, "UPDATE reward_jobs SET done_at = clock_timestamp() WHERE id = $1", jobID); err != nil { return false, err }\n    if beforeCommit != nil { beforeCommit() } // local crash test only; pass nil normally\n    if err := tx.Commit(ctx); err != nil { return false, err }\n    return true, nil\n}',
        "Assume reward_jobs is migrated and the worked creditThroughTx helper is supplied. Write @0: in one Read Committed transaction, lock the oldest available pending row, return false with no error if none is available, credit through its stored cutoff, mark it done, invoke the optional test hook, commit, then return true.",
        "WorkOne|processOneReward|runOneReward",
        "Use WorkOne for the ticket with context, errors, time, pgx, and pgxpool imported. creditThroughTx uses the same transaction and does not commit. Keep this transaction DB-only and pass nil for the hook outside local testing; row locks are not durable leases.",
        "FOR UPDATE SKIP LOCKED~Pending row claim~Prevents concurrent processing of that unlocked job until transaction ends|pgx.ErrNoRows~Queue state~Means nothing was available to lock right now|tx.Commit~Atomic publication~Makes both credit and completion durable or neither",
        "Mark done in a different transaction and a crash can lose the credit or leave paid work queued for another attempt.",
      ),
      l(
        "riJobLoop",
        "Poll the queue with a cancellation budget",
        "riJobStep",
        "func @0(ctx context.Context, pool *pgxpool.Pool) error {\n    ticker := time.NewTicker(@1 * time.Millisecond)\n    defer ticker.Stop()\n    for {\n        if ctx.Err() != nil { return ctx.Err() }\n        stepCtx, cancel := context.WithTimeout(ctx, 3*time.Second)\n        worked, err := store.WorkOne(stepCtx, pool, nil)\n        cancel()\n        if err != nil { return err }\n        if worked { continue }\n        select {\n        case <-ctx.Done(): return ctx.Err()\n        case <-ticker.C:\n        }\n    }\n}",
        "Assume store.WorkOne is supplied with the same signature as the worked worker step. Write @0 with a @1-ms ticker, 3-second context per store.WorkOne call, immediate cancellation after each call, a stop on DB errors, and cancelable waiting only when no job is available.",
        "Run,250|runRewardWorker,500|runGoldWorker,750",
        "Import context, time, pgxpool, and idle-engine/internal/store. Run Run with a cancelable parent context in the local command. Returning an error makes failures visible; restarting the command retries pending work. The test starts one-job processes so the assertion is deterministic.",
        "time.NewTicker~Empty-queue pacing~Prevents a short polling loop from hammering Postgres|context.WithTimeout~Step budget~Bounds database work in the claim transaction|select~Cancelable idle wait~Lets shutdown interrupt the pause",
        "Polling continuously on an empty queue burns resources; using defer cancel inside the long-running loop keeps resources until the worker exits.",
      ),
      l(
        "riJobRecovery",
        "Prove a real worker crash rolls back",
        "riJobLoop riTest",
        '// In the same package, in a file ending in _test.go.\n// Imports: context, errors, os, os/exec, testing, time and idle-engine/internal/db.\nfunc TestRewardWorkerChild(t *testing.T) {\n    mode := os.Getenv("RAVEN_TEST_WORKER")\n    if mode == "" { return }\n    ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)\n    defer cancel()\n    pool, err := db.OpenPool(ctx, os.Getenv("RAVEN_TEST_DB_URL"))\n    if err != nil { t.Fatal(err) }\n    defer pool.Close()\n    worked, err := WorkOne(ctx, pool, func() {\n        if mode == "crash" { os.Exit(99) }\n    })\n    if err != nil || !worked { t.Fatalf("worker: worked=%t err=%v", worked, err) }\n}\n\nfunc Test@0(t *testing.T) {\n    dsn := os.Getenv("RAVEN_TEST_DB_URL")\n    if dsn == "" { t.Skip("set RAVEN_TEST_DB_URL to a fresh test DB") }\n    ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)\n    defer cancel()\n    pool, err := db.OpenPool(ctx, dsn)\n    if err != nil { t.Fatal(err) }\n    defer pool.Close()\n\n    // Fixture: dedicated database with all four migrations applied and no pending jobs.\n    var pending int64\n    if err := pool.QueryRow(ctx, "SELECT count(*) FROM reward_jobs WHERE done_at IS NULL").Scan(&pending); err != nil || pending != 0 {\n        t.Fatalf("need a fresh queue: pending=%d err=%v", pending, err)\n    }\n    const playerID int64 = @1\n    start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)\n    through := start.Add(4 * time.Minute)\n    if _, err := pool.Exec(ctx, "INSERT INTO players (id, gold, rewarded_through) VALUES ($1, 0, $2)", playerID, start); err != nil { t.Fatal(err) }\n    jobID, err := EnqueueReward(ctx, pool, playerID, through)\n    if err != nil { t.Fatal(err) }\n\n    run := func(mode string) ([]byte, error) {\n        cmd := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestRewardWorkerChild$")\n        cmd.Env = append(os.Environ(), "RAVEN_TEST_WORKER="+mode)\n        return cmd.CombinedOutput()\n    }\n    out, err := run("crash")\n    var exit *exec.ExitError\n    if !errors.As(err, &exit) || exit.ExitCode() != 99 { t.Fatalf("wanted crash at hook: %v: %s", err, out) }\n\n    // Lock-read waits for Postgres to release any lock from the dead process.\n    var done bool\n    if err := pool.QueryRow(ctx, "SELECT done_at IS NOT NULL FROM reward_jobs WHERE id = $1 FOR UPDATE", jobID).Scan(&done); err != nil || done {\n        t.Fatalf("after crash: done=%t err=%v", done, err)\n    }\n    check := func(wantGold int64, wantCursor time.Time, wantDone int64) {\n        t.Helper()\n        var gold, jobs, completed int64\n        var cursor time.Time\n        err := pool.QueryRow(ctx, "SELECT p.gold, p.rewarded_through, count(j.id), count(j.done_at) FROM players p JOIN reward_jobs j ON j.player_id = p.id WHERE p.id = $1 GROUP BY p.id", playerID).Scan(&gold, &cursor, &jobs, &completed)\n        if err != nil || gold != wantGold || !cursor.Equal(wantCursor) || jobs != 1 || completed != wantDone {\n            t.Fatalf("gold=%d cursor=%s jobs=%d done=%d err=%v", gold, cursor, jobs, completed, err)\n        }\n    }\n    check(0, start, 0)\n    if out, err := run("resume"); err != nil { t.Fatalf("restart: %v: %s", err, out) }\n    check(12, through, 1)\n    if worked, err := WorkOne(ctx, pool, nil); err != nil || worked { t.Fatalf("expected empty queue: worked=%t err=%v", worked, err) }\n}',
        "With all four sprint migrations applied and db.OpenPool, EnqueueReward and WorkOne from the worked examples, write the helper and Test@0 using fixture player @1. Crash after both writes and before commit, prove no writes survived, start a new process, then verify one completed job and exactly 12 gold.",
        "RewardWorkerRecovery,9101|GoldWorkerRecovery,9102|RetryWorkerRecovery,9103",
        "Set RAVEN_TEST_DB_URL to a dedicated fresh Postgres test database with all four migrations applied, then run the worked test with go test ./internal/store -run '^TestRewardWorkerRecovery$' -v. A skipped test is not proof. The fixed fixture is intentionally safe only in a disposable test DB; recreate the fixture DB before repeating the same case.",
        "exec.CommandContext~Real process restart~Runs only the named test helper with a deadline|os.Exit(99)~Hard crash signal~Skips Go defers after the writes but before commit|check(12, through, 1)~Durable result~Proves one recorded completion and one credit after restart",
        "Merely returning an error exercises deferred rollback, not what PostgreSQL does when a worker process dies without cleanup.",
      ),
    ],
    {
      incident:
        "Build ticket: hand off an authoritative reward cutoff to a Postgres worker and prove a restart recovers it. Keep selection, credit and acknowledgment in one short DB-only transaction; no lease, external calls or new infrastructure.",
      interviewFollowUp: {
        question:
          "Why keep this transaction short, and would it also make an external notification exactly once?",
        answer:
          "The job foreign key and required cutoff keep job data valid, but the single transaction on cursor, gold and job marker preserves one committed database effect across retries, with no separate worker ledger (ACID consistency, not CAP). I target under 10 ms, not as a correctness boundary: longer transactions hold locks and a pool slot and can hold back the xmin horizon if they retain an old snapshot or transaction ID, delaying VACUUM removal of dead rows. Commit flushes WAL under default synchronous_commit and fsync on persistent storage, but cannot undo an external call; use a lease and downstream idempotency for slow work, or a transactional outbox for notification intent.",
      },
    },
    check(
      "Apply the reward_jobs migration, enqueue a fixture four minutes past the player’s cursor, and keep reward credit and job acknowledgment in the same transaction.",
      "riJobSchema",
      "riJobEnqueue",
      "riJobStep",
    ),
    check(
      "Run the worked subprocess recovery test against a fresh local test database. Show a non-skipped PASS. The test must prove that an abrupt exit before commit leaves gold and cursor unchanged and the job pending, and that restart credits 12 gold, completes the job once, and leaves no further work.",
      "riJobRecovery",
    ),
  ),
].map((entry) => {
  const teamReview = sprintTeamWorkflow[entry.chunks.at(-1)?.id ?? ""];
  return teamReview ? { ...entry, boss: { ...entry.boss, teamReview } } : entry;
});
