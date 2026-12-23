import type { Unit } from "../types";

export default {
  "factory": [
    {
      "construct": "pgxpool import",
      "mechanics": "The import makes pgx v5's pool package available under its declared name, pgxpool.",
      "failureMode": "Import the root pgx package alone and pgxpool.NewWithConfig is not in scope.",
      "misconception": "Importing the package does not open a connection.",
      "answer": "I use pgxpool when multiple requests share a managed set of database connections. The import only supplies symbols; configuration and startup happen later.",
      "followUps": [
        "When is a single pgx.Conn sufficient?"
      ]
    }
  ],
  "env": [
    {
      "construct": "os.Getenv",
      "mechanics": "Go reads the process environment for that key and returns a string; unset keys return an empty string.",
      "failureMode": "A misspelled deployment key silently looks empty, so code can take its fallback instead of dialing the intended database.",
      "misconception": ".env files do not automatically populate os.Getenv.",
      "answer": "I read deployment settings from the environment and validate required values explicitly. I use LookupEnv if unset and deliberately empty need different treatment.",
      "followUps": [
        "How would you test this without changing other tests' configuration?"
      ]
    }
  ],
  "fallback": [
    {
      "construct": "if setting == \"\"",
      "mechanics": "The branch replaces the current value only when it is the empty string.",
      "failureMode": "Without fallback or validation, an unset setting can reach the parser and trigger unrelated defaults or a confusing connection failure.",
      "misconception": "This does not treat whitespace as empty or set the process environment.",
      "answer": "I use an empty-value fallback only for an intentional local default. For a required production setting, I'd return a clear startup error instead.",
      "followUps": [
        "How would you prevent production from falling back to localhost?"
      ]
    }
  ],
  "parse": [
    {
      "construct": "pgxpool.ParseConfig",
      "mechanics": "Parses the connection string and pool settings into the config expected by NewWithConfig; it doesn't dial PostgreSQL.",
      "failureMode": "Ignore the returned error and a malformed DSN can fail startup later or leave no usable config to modify.",
      "misconception": "Parsing successfully does not prove the host exists or credentials work.",
      "answer": "I parse and check the connection configuration before applying pool limits. I verify the connection separately with a bounded Ping.",
      "followUps": [
        "Where would you surface a malformed DSN without logging credentials?"
      ]
    }
  ],
  "size": [
    {
      "construct": "MaxConns",
      "mechanics": "Caps pooled connections for this one pool; when all connections are busy, new acquisitions wait for capacity or cancellation.",
      "failureMode": "A cap above the database budget across replicas can yield too many connections. A cap that's too small queues requests behind long queries.",
      "misconception": "It is not a fleet-wide PostgreSQL setting or a guarantee that all slots exist at startup.",
      "answer": "I size each pool against the server's connection budget and replica count. I'd watch wait time as well as query time before increasing it.",
      "followUps": [
        "What changes if you double the number of application replicas?"
      ]
    }
  ],
  "life": [
    {
      "construct": "MaxConnLifetime",
      "mechanics": "Sets an age limit used by the pool to retire and replace connections; it is not a per-query deadline.",
      "failureMode": "An overly short lifetime churns connections and increases connection setup load; a long setting keeps old sessions around longer.",
      "misconception": "It does not kill every query as soon as its connection reaches that age.",
      "answer": "I rotate connections so sessions don't live forever. I set query deadlines separately and consider lifetime jitter to spread replacement work.",
      "followUps": [
        "How would you avoid connections from all replicas expiring together?"
      ]
    }
  ],
  "idle": [
    {
      "construct": "MaxConnIdleTime",
      "mechanics": "Lets pool maintenance retire unused connections that have been idle beyond the configured duration.",
      "failureMode": "Too low a threshold can force repeated reconnects after small gaps; too high can reserve server slots that a quiet service doesn't need.",
      "misconception": "Idle age is not total connection age and does not time out an active query.",
      "answer": "I use idle retirement to release unused database connections after a burst. Connection lifetime and query duration are separate controls.",
      "followUps": [
        "What signals would tell you an idle timeout is too short?"
      ]
    }
  ],
  "pool": [
    {
      "construct": "pgxpool.NewWithConfig",
      "mechanics": "Builds a concurrency-safe pgx pool using a config produced by ParseConfig, and returns a pool or an error.",
      "failureMode": "Treat constructor success as readiness and the first request can discover bad credentials or an unreachable server.",
      "misconception": "A pool is not one connection, and constructing it is not a successful connection probe.",
      "answer": "I create one process-level pool with explicit limits and verify connectivity before serving. Its owner also closes it during shutdown.",
      "followUps": [
        "Why not create a pool inside each HTTP handler?"
      ]
    }
  ],
  "probeLimit": [
    {
      "construct": "n * time.Second",
      "mechanics": "Multiplies a numeric count by the time.Second duration constant to express the intended timeout.",
      "failureMode": "Using a bare numeric duration such as 5 means five nanoseconds, so the startup probe can expire immediately.",
      "misconception": "time.Duration is not measured in seconds unless you multiply by the unit.",
      "answer": "I attach units explicitly to make the timeout unambiguous. This value caps the probe when I pass it to a deadline-aware context.",
      "followUps": [
        "How would you parse a value like 750ms from configuration?"
      ]
    }
  ],
  "probeCtx": [
    {
      "construct": "context.WithTimeout",
      "mechanics": "Creates a child context that ends on its own timeout or an earlier parent cancellation, and returns the cancellation function.",
      "failureMode": "Use a background context with no deadline and an unavailable DB can delay startup longer than intended.",
      "misconception": "A timeout cannot interrupt arbitrary code that ignores the context.",
      "answer": "I derive a short probe budget from the startup context. That keeps the probe bounded and still respects cancellation from its caller.",
      "followUps": [
        "What if the parent deadline is sooner?"
      ]
    }
  ],
  "probeCancel": [
    {
      "construct": "defer cancel()",
      "mechanics": "Schedules the derived context's cancellation when the enclosing function returns, releasing associated resources promptly.",
      "failureMode": "Returning early without cancellation leaves the timer or parent link in place until it expires or the parent ends.",
      "misconception": "This cleanup doesn't cancel the parent and does not run at the end of an if block.",
      "answer": "I defer cancel immediately after creating the child so all returns clean it up. If this were a long-lived loop, I'd scope each operation separately rather than stacking defers.",
      "followUps": [
        "Where would you place the cancellation inside a long-running worker loop?"
      ]
    }
  ],
  "ping": [
    {
      "construct": "Pool.Ping(ctx)",
      "mechanics": "Acquires a connection under the supplied context and checks communication with PostgreSQL before releasing it.",
      "failureMode": "If you skip it, a misconfigured deployment can start HTTP successfully and fail every query on the first request.",
      "misconception": "One successful ping does not prove migrations, table permissions, or every pooled connection.",
      "answer": "I use a bounded ping as a real startup check instead of trusting pool creation. I use a targeted query when readiness must also verify schema or permissions.",
      "followUps": [
        "What would you add if the app requires a particular table to exist?"
      ]
    }
  ],
  "close": [
    {
      "construct": "Pool.Close()",
      "mechanics": "Closes the pool and waits for checked-out connections to be returned; subsequent acquisitions fail.",
      "failureMode": "Omit cleanup in startup failure or repeated tests and sockets survive unnecessarily. Leave rows open and pool close may stall waiting for their connection.",
      "misconception": "Closing the pool is not the same as canceling individual in-flight requests.",
      "answer": "I stop accepting work and drain in-flight operations before closing the shared pool. Each query or transaction is responsible for returning its acquired connection.",
      "followUps": [
        "How could an unfinished Rows iterator delay shutdown?"
      ]
    }
  ],
  "probeGuard": [
    {
      "construct": "Close and fmt.Errorf(\"ping: %w\", err)",
      "mechanics": "On probe failure the branch closes the newly created pool and wraps the cause in a startup error.",
      "failureMode": "Returning the error without closing leaks startup resources; using arbitrary formatting that doesn't wrap loses errors.Is/As clues.",
      "misconception": "Wrapping an error is not the same as logging and swallowing it.",
      "answer": "If the ping fails, I clean up what startup already allocated and return a labeled error with the original cause. The caller can report it once or classify it.",
      "followUps": [
        "Who should own logging this error?"
      ]
    }
  ],
  "single": [
    {
      "construct": "INSERT … RETURNING id + QueryRow.Scan",
      "mechanics": "PostgreSQL inserts and returns the generated id in one statement. QueryRow exposes execution and decode errors at Scan.",
      "failureMode": "Drop RETURNING and Scan cannot obtain an id; a separate “last inserted row” lookup can race other writes.",
      "misconception": "QueryRow does not report the query error until Scan.",
      "answer": "I insert and return the database-assigned id in one round trip. I bind the value and check Scan because that's where pgx reports execution and decoding failures.",
      "followUps": [
        "What happens if the INSERT returns no row?"
      ]
    }
  ],
  "one": [
    {
      "construct": "SELECT … WHERE id = $1 + Scan",
      "mechanics": "The placeholder binds an argument; Scan reads the result into a pointer and reports pgx.ErrNoRows for a missing key.",
      "failureMode": "Ignore Scan and an absent player can look like a real balance of zero.",
      "misconception": "QueryRow does not enforce uniqueness; the key constraint does.",
      "answer": "I read the balance by a unique key with a bound argument. I distinguish a missing row from a stored zero and from transient database errors.",
      "followUps": [
        "How should an HTTP handler map the three outcomes?"
      ]
    }
  ],
  "missing": [
    {
      "construct": "errors.Is(err, pgx.ErrNoRows)",
      "mechanics": "Checks the sentinel directly or through wrapped causes.",
      "failureMode": "Treat every error as not found and timeouts masquerade as legitimate 404s.",
      "misconception": "Comparing formatted error strings is not equivalent to unwrapping the error chain.",
      "answer": "I translate only ErrNoRows to a missing record. Transport or deadline errors go through the normal failure path rather than being reported as absent.",
      "followUps": [
        "Does errors.Is still work after fmt.Errorf with %w?"
      ]
    }
  ],
  "exec": [
    {
      "construct": "Exec(ctx, UPDATE..., args...)",
      "mechanics": "Sends a write with parameters and returns a command tag plus an error without decoding result rows.",
      "failureMode": "Omit the WHERE condition and every player is changed; omit checking the error and a rejected write looks successful.",
      "misconception": "An UPDATE matching zero rows need not return an error.",
      "answer": "I use Exec for a write with no result row to scan. I check the error first, then use the tag if the caller needs to know whether a player matched.",
      "followUps": [
        "When would UPDATE RETURNING with QueryRow be a better fit?"
      ]
    }
  ],
  "affected": [
    {
      "construct": "CommandTag.RowsAffected()",
      "mechanics": "Returns the row count reported by PostgreSQL for this command.",
      "failureMode": "If a handler assumes nil error means one update, it can claim success for a missing player.",
      "misconception": "For PostgreSQL UPDATE this is not necessarily the count of values that changed; matching rows can be updated to the same value.",
      "answer": "I read the affected count when the operation expects to match a row. For a unique player update, zero is a useful not-found signal and one is the expected match.",
      "followUps": [
        "What if the update deliberately includes a predicate besides id?"
      ]
    }
  ],
  "remove": [
    {
      "construct": "DELETE … WHERE id = $1",
      "mechanics": "Deletes rows matching the supplied key and returns a command tag; foreign keys can block or cascade depending on schema rules.",
      "failureMode": "Omitting WHERE can erase all eligible rows; assuming all related records disappear can leave an operation rejected by a foreign key.",
      "misconception": "Deleting a nonexistent key does not automatically produce ErrNoRows.",
      "answer": "I scope deletes by the bound key and use RowsAffected if the API distinguishes missing records. I also know whether dependent records prevent or cascade the delete.",
      "followUps": [
        "Would an idempotent DELETE return success on a repeat?"
      ]
    }
  ],
  "many": [
    {
      "construct": "pgx.Query",
      "mechanics": "Returns a Rows stream for a multi-row result and keeps that connection occupied until the rows close.",
      "failureMode": "Ignoring the stream after acquisition can starve the pool under load.",
      "misconception": "A nil initial Query error isn't proof all rows arrived successfully.",
      "answer": "I use Query when I expect a result set and ensure it closes. I also check the iterator's final error to catch failures mid-stream.",
      "followUps": [
        "How would you cap a response that could include millions of rows?"
      ]
    }
  ],
  "rowsClose": [
    {
      "construct": "defer rows.Close()",
      "mechanics": "Closes the rows on every function return, including early decode failures; the pool may then reuse the connection.",
      "failureMode": "An early return without closing leaves the stream holding a connection and can exhaust the pool.",
      "misconception": "Reaching EOF normally closes Rows; the defer mainly protects early exits.",
      "answer": "I defer Close immediately after a successful Query. That protects every early exit, and I still check Rows.Err after iteration.",
      "followUps": [
        "What must you do before deferring Close if Query returns an error?"
      ]
    }
  ],
  "next": [
    {
      "construct": "for rows.Next()",
      "mechanics": "Advances to each pending row and returns false on exhaustion or failure.",
      "failureMode": "Scan before advancing or ignore the terminal error and you can mishandle the first row or return incomplete data.",
      "misconception": "false does not always mean clean EOF.",
      "answer": "I call Next before scanning each row. Once it returns false, I check Err before treating the result as complete.",
      "followUps": [
        "How would you handle an error after already streaming part of a response?"
      ]
    }
  ],
  "scan": [
    {
      "construct": "Rows.Scan(&dest)",
      "mechanics": "Decodes the current row into addressable destinations in select-column order.",
      "failureMode": "Use a mismatched type, wrong column order, or nullable field into an incompatible destination and decoding fails or mislabels values.",
      "misconception": "Scan does not advance the cursor by itself.",
      "answer": "I scan each selected column into the matching Go type and handle NULL deliberately. A scan error is a failed read, not a reason to silently skip a row.",
      "followUps": [
        "How would you scan an optional balance?"
      ]
    }
  ],
  "rowsErr": [
    {
      "construct": "Rows.Err() after Next",
      "mechanics": "Reports a query or protocol error encountered before or during row iteration, after iteration has ended.",
      "failureMode": "A network drop mid-result can look like normal end-of-stream if you never check Err.",
      "misconception": "Checking only Query's initial return doesn't cover errors later in delivery.",
      "answer": "I check Scan per row and Err once the iterator stops. That prevents a partial result from masquerading as a complete successful query.",
      "followUps": [
        "If the response is already on the wire, how would you signal incompleteness?"
      ]
    }
  ],
  "mux": [
    {
      "construct": "http.NewServeMux()",
      "mechanics": "Creates an HTTP handler that maps registered URL patterns to handlers for requests passed to it.",
      "failureMode": "Register routes on this mux but start a server with a different Handler and callers see 404s.",
      "misconception": "Creating a mux does not listen on a network address.",
      "answer": "I use an explicit mux and pass it to the server so routing isn't hidden global state. Then I can exercise the same handler in tests without opening a port.",
      "followUps": [
        "When is DefaultServeMux a poor fit?"
      ]
    }
  ],
  "route": [
    {
      "construct": "HandleFunc(\"POST /v1/players/{id}/claims\", handler)",
      "mechanics": "In Go 1.22+ syntax, this registers a route plus an HTTP method and captures one path segment as id.",
      "failureMode": "Omit the method and other verbs can reach the mutation handler; leave a conflicting pattern and registration can panic.",
      "misconception": "A route wildcard extracts a string; it does not validate identity or authorization.",
      "answer": "I restrict the claim route to POST and use a named path capture for the id. The handler still validates the id and enforces authorization.",
      "followUps": [
        "What response should a GET to the same path receive?"
      ]
    }
  ],
  "path": [
    {
      "construct": "r.PathValue(\"id\")",
      "mechanics": "Returns the path capture named id supplied by the matched mux pattern or an empty string if missing.",
      "failureMode": "Using a different capture name yields an empty string, and an unvalidated id can be sent to storage.",
      "misconception": "PathValue is not a query-string parser or a number parser.",
      "answer": "I read the capture by its registered name and parse it into a validated positive identifier before doing work. A malformed identifier becomes a client error, not a database call.",
      "followUps": [
        "How would you supply a path value in a direct handler unit test?"
      ]
    }
  ],
  "cap": [
    {
      "construct": "http.MaxBytesReader",
      "mechanics": "Wraps the request body so reads past the byte limit fail instead of accepting arbitrarily large input.",
      "failureMode": "Without a limit, a large body can waste memory or CPU and hold a handler busy.",
      "misconception": "It is not merely checking Content-Length, and it does not validate the JSON.",
      "answer": "I enforce a byte limit on the reader before decoding so even streamed input is bounded. I can recognize the size error and return 413 separately from malformed JSON.",
      "followUps": [
        "What if the caller lies about Content-Length?"
      ]
    }
  ],
  "decoder": [
    {
      "construct": "json.NewDecoder(r.Body)",
      "mechanics": "Creates a reader-based JSON decoder; a later Decode consumes the next value.",
      "failureMode": "Reading an unbounded body into a byte slice first may allocate the entire payload unnecessarily.",
      "misconception": "Constructing the decoder does not validate the input, and one Decode does not assert end-of-input.",
      "answer": "I decode directly from the bounded request reader. If exactly one JSON value is required, I check that the next decode is EOF and can opt into stricter unknown-field checks.",
      "followUps": [
        "What happens if the payload contains two valid JSON objects?"
      ]
    }
  ],
  "decode": [
    {
      "construct": "Decode(&payload)",
      "mechanics": "Reads the next JSON value and assigns compatible fields through a non-nil pointer.",
      "failureMode": "Pass a non-pointer or incompatible field value and decoding fails; use partial data after failure and handlers may process invalid requests.",
      "misconception": "A successful decode doesn't prove required fields are present or semantically valid.",
      "answer": "I decode into a request-specific struct and stop if decoding fails. Then I validate business invariants separately because well-formed JSON can still be invalid input.",
      "followUps": [
        "How do you distinguish an omitted field from a legitimate zero?"
      ]
    }
  ],
  "bad": [
    {
      "construct": "http.Error plus return",
      "mechanics": "Writes the supplied response status and a plain-text message; return stops further handler work.",
      "failureMode": "Omit return and a request can still execute a mutation after receiving a 400.",
      "misconception": "http.Error does not throw an exception or end the handler on its own.",
      "answer": "I write a generic client error and return immediately. I only log safe diagnostic context and can classify oversized bodies separately.",
      "followUps": [
        "What if the response headers were already sent?"
      ]
    }
  ],
  "server": [
    {
      "construct": "http.Server{Addr, Handler}",
      "mechanics": "Sets the listener address and the handler entry point for the server.",
      "failureMode": "Using an empty or unintended address can bind the wrong interface or port; a nil Handler uses the default mux.",
      "misconception": "Creating this struct doesn't begin serving and does not enable all timeouts automatically.",
      "answer": "I create the server explicitly so the listen address and routing are obvious. I configure timeouts and keep the server handle for shutdown.",
      "followUps": [
        "How would you expose it inside a container but keep local development loopback-only?"
      ]
    }
  ],
  "ReadHeaderTimeout": [
    {
      "construct": "Server.ReadHeaderTimeout",
      "mechanics": "Limits the time spent reading request headers, separately from reading the request body.",
      "failureMode": "With no effective header timeout, slow clients can keep connections occupied without finishing headers.",
      "misconception": "This timeout is not a body budget or a per-handler query deadline.",
      "answer": "I cap header reading so slow headers don't hold connections indefinitely. I choose separate body and handler deadlines based on what the endpoints do.",
      "followUps": [
        "Why not make the header timeout cover uploads?"
      ]
    }
  ],
  "ReadTimeout": [
    {
      "construct": "Server.ReadTimeout",
      "mechanics": "Sets a server read deadline for the entire request, including the body.",
      "failureMode": "Set it too small and legitimate slow uploads error; leave it unbounded without downstream limits and slow bodies occupy connections.",
      "misconception": "It is not an application execution timeout and does not replace a size limit.",
      "answer": "I set a request read budget and cap body bytes as a separate control. For streaming uploads I'd revisit the deadline instead of applying the same short value blindly.",
      "followUps": [
        "What happens to a legitimate large upload on a weak connection?"
      ]
    }
  ],
  "WriteTimeout": [
    {
      "construct": "Server.WriteTimeout",
      "mechanics": "Sets a deadline around response writes, normally reset when a new request's headers are read.",
      "failureMode": "An overly short deadline can break streaming or deliberately long responses; an unbounded slow reader can tie up the service.",
      "misconception": "It does not automatically cancel database work in the handler.",
      "answer": "I give responses a write budget so a slow client can't hold them indefinitely. I put a separate context deadline around expensive backend work.",
      "followUps": [
        "How would you handle an endpoint designed for long-lived streams?"
      ]
    }
  ],
  "IdleTimeout": [
    {
      "construct": "Server.IdleTimeout",
      "mechanics": "Bounds how long a keep-alive connection waits for the next request; a zero value uses ReadTimeout if set.",
      "failureMode": "Too short increases reconnection overhead; too long can leave quiet sockets consuming resources.",
      "misconception": "IdleTimeout is not a timeout for a currently executing handler.",
      "answer": "I set the idle budget for keep-alive connections between requests. It protects idle resources without imposing the same policy on in-flight work.",
      "followUps": [
        "How would a reverse proxy's idle policy affect your choice?"
      ]
    }
  ],
  "serve": [
    {
      "construct": "ListenAndServe()",
      "mechanics": "Opens a TCP listener and accepts HTTP traffic until the server stops or fails; it returns a non-nil error.",
      "failureMode": "Ignore the error and a port conflict may leave a process running without serving. Call it before arranging shutdown and later setup won't run.",
      "misconception": "The method blocks; it doesn't start in the background by itself.",
      "answer": "I start serving only after dependencies are verified and arrange signal handling first. I distinguish an expected shutdown from a listen failure.",
      "followUps": [
        "What health signal would catch a server that never bound?"
      ]
    }
  ],
  "serveExit": [
    {
      "construct": "errors.Is(err, http.ErrServerClosed)",
      "mechanics": "Recognizes the normal sentinel returned by serving after Close or Shutdown, even if wrapped.",
      "failureMode": "Treat all returns as benign and a bind error goes unnoticed; treat every error as fatal and routine shutdown looks like a crash.",
      "misconception": "ErrServerClosed says the serving loop stopped; it doesn't prove Shutdown finished draining successfully.",
      "answer": "I suppress the normal server-closed sentinel but surface unexpected serve errors. I still check the separate error from Shutdown.",
      "followUps": [
        "What if shutdown returns DeadlineExceeded?"
      ]
    }
  ],
  "signals": [
    {
      "construct": "signal.NotifyContext",
      "mechanics": "Returns a child context canceled when a listed signal arrives or the parent ends, plus a stop function that releases notification handling.",
      "failureMode": "Ignore SIGTERM and a deployment stop can terminate without draining; never call stop and signal handling remains registered longer than intended.",
      "misconception": "Receiving a signal context cancellation doesn't by itself close the server or the pool.",
      "answer": "I convert process stop signals into a context event to trigger a deliberate shutdown path. I stop the signal registration once I no longer need it.",
      "followUps": [
        "What commonly sends SIGTERM during a deployment?"
      ]
    }
  ],
  "waitSignal": [
    {
      "construct": "<-ctx.Done() followed by stop()",
      "mechanics": "Blocks until the cancellation channel closes and then releases the signal notification registration.",
      "failureMode": "Wait on a context with no cancellation source and shutdown never triggers; forget to start HTTP concurrently and you can block before serving.",
      "misconception": "Reading Done doesn't describe which signal arrived or what cleanup is needed.",
      "answer": "I wait for cancellation as the trigger, then run cleanup under its own budget. I release the signal registration so subsequent signals can follow normal handling if applicable.",
      "followUps": [
        "How would you stop waiting if the HTTP listener fails first?"
      ]
    }
  ],
  "fresh": [
    {
      "construct": "WithTimeout(context.Background(), drainBudget)",
      "mechanics": "Creates a grace-period context that starts active even though the signal context has already ended.",
      "failureMode": "Derive it from the canceled signal context and Shutdown receives an already-expired budget, so waiting for active requests ends immediately.",
      "misconception": "The fresh drain context is not a blanket reason to ignore request cancellation elsewhere.",
      "answer": "I use a fresh, bounded context for the drain because the shutdown signal already canceled the startup/run context. I still defer cancel to release the timer.",
      "followUps": [
        "What should the process do if the drain budget expires?"
      ]
    }
  ],
  "shutdown": [
    {
      "construct": "Server.Shutdown(ctx)",
      "mechanics": "Closes listeners and idle connections, then waits for tracked active HTTP connections to become idle until the context ends.",
      "failureMode": "Closing shared dependencies first can break requests that are still draining. No deadline can leave shutdown hanging behind a long request.",
      "misconception": "Shutdown does not handle hijacked connections such as WebSockets automatically or force-close everything on timeout.",
      "answer": "I stop accepting new traffic and allow active requests a fixed grace period. I separately coordinate resources and long-lived connections the server can't drain itself.",
      "followUps": [
        "When would you call Close as a fallback?"
      ]
    }
  ],
  "tx": [
    {
      "construct": "pool.Begin(ctx)",
      "mechanics": "Acquires a connection and begins a PostgreSQL transaction; later tx methods use the same transaction.",
      "failureMode": "Issue a write on the pool instead of tx and it can commit independently, breaking atomicity.",
      "misconception": "Canceling the Begin context is not an automatic transaction rollback for the transaction's lifetime.",
      "answer": "I route every operation in the atomic unit through the same tx and check Begin before using it. I explicitly finish the transaction on all paths.",
      "followUps": [
        "What isolation level do you need for this particular invariant?"
      ]
    }
  ],
  "undo": [
    {
      "construct": "defer tx.Rollback(ctx)",
      "mechanics": "Registers a best-effort rollback on function exit; after a successful commit pgx reports the transaction already closed.",
      "failureMode": "An early return without a rollback can hold open a transaction and its locks. An already-canceled cleanup context may not let rollback run normally.",
      "misconception": "Deferred rollback after Commit does not undo a committed transaction.",
      "answer": "I add rollback immediately after Begin so error paths release the transaction. I explicitly check Commit and don't treat the fallback as the primary completion path.",
      "followUps": [
        "What cleanup context would you consider if the request already expired?"
      ]
    }
  ],
  "balanceLock": [
    {
      "construct": "SELECT … FOR UPDATE",
      "mechanics": "Acquires an exclusive row lock on the selected player within the transaction, making competing row writers wait until completion.",
      "failureMode": "Run the lock outside the transaction that uses it and it releases before the decision. Lock multiple rows inconsistently and deadlocks are possible.",
      "misconception": "It does not block ordinary MVCC reads in the way it blocks competing writers.",
      "answer": "I lock the player row if the business decision depends on inspecting and then changing its current state. The scan and update stay in the same short transaction.",
      "followUps": [
        "When is a single conditional UPDATE better than a locking SELECT?"
      ]
    }
  ],
  "ledger": [
    {
      "construct": "INSERT INTO ledger with bound fields",
      "mechanics": "Adds persistent claim evidence inside the same transaction; uniqueness comes from a separate constraint, typically scoped to player and request key.",
      "failureMode": "Without the scoped unique rule, replay can record and pay the same request twice. Outside the tx, evidence and balance can diverge.",
      "misconception": "A request_key column alone doesn't enforce deduplication.",
      "answer": "I record the claim and credit the player atomically. A database uniqueness constraint arbitrates competing requests, rather than a separate check in application code.",
      "followUps": [
        "What happens if the same request key is reused with a different payload?"
      ]
    }
  ],
  "deltaSQL": [
    {
      "construct": "SET balance = balance + $1",
      "mechanics": "PostgreSQL computes the new balance from the row's current value as part of an UPDATE, locking the updated row.",
      "failureMode": "Read a value, add in Go and write a stale absolute value, and concurrent increments can overwrite one another.",
      "misconception": "An atomic increment is not automatically idempotent.",
      "answer": "I increment the value inside PostgreSQL to avoid an application read-modify-write race. I add a separate request deduplication rule if clients may retry.",
      "followUps": [
        "What predicate would prevent going below zero on debit?"
      ]
    }
  ],
  "credit": [
    {
      "construct": "tx.Exec + balance = balance + $1",
      "mechanics": "Executes the increment on the transaction's connection so it shares commit/rollback with the ledger operation.",
      "failureMode": "Using pool.Exec separately can leave a credit even after ledger insertion fails. Ignoring the command tag also hides missing targets when that matters.",
      "misconception": "A nil Exec error doesn't mean the transaction has committed.",
      "answer": "I write the credit through the transaction that owns the ledger claim. Only a successful commit makes the whole mutation durable as one unit.",
      "followUps": [
        "What if the update matched zero rows?"
      ]
    }
  ],
  "pgerr": [
    {
      "construct": "errors.As(err, &pgErr)",
      "mechanics": "Searches the error chain for a PostgreSQL error and assigns the pointer target on match.",
      "failureMode": "A direct type assertion misses a wrapped server error; dereferencing without checking the result can panic.",
      "misconception": "Transport errors need not contain a PgError or SQLSTATE.",
      "answer": "I use errors.As so I can classify server errors even when they are wrapped. If there is no server error, I keep the normal error path rather than inventing a code.",
      "followUps": [
        "Why is the target passed as &pgErr when pgErr is already a pointer?"
      ]
    }
  ],
  "andGuard": [
    {
      "construct": "ok && pgErr.Code == code",
      "mechanics": "Go evaluates the right operand only if the left operand was true, so code is inspected only after successful extraction.",
      "failureMode": "Reverse the conditions and a nil PgError can be dereferenced before the guard.",
      "misconception": "The right side isn't guaranteed to run, so don't rely on it for required side effects.",
      "answer": "I guard the error extraction result before inspecting its fields. Short-circuit evaluation preserves the safe order without nesting the conditions.",
      "followUps": [
        "How would you protect this expression if the boolean didn't prove the pointer was non-nil?"
      ]
    }
  ],
  "duplicate": [
    {
      "construct": "SQLSTATE 23505 plus ConstraintName",
      "mechanics": "Identifies a unique violation on the specific request-deduplication constraint rather than any unique index.",
      "failureMode": "Classifying every 23505 as replay can hide other integrity failures and return false success. After a PostgreSQL statement error the transaction must be rolled back before continuing unless isolated with a savepoint.",
      "misconception": "A duplicate key error doesn't prove the repeated payload is equivalent.",
      "answer": "I check both the SQLSTATE and the designated idempotency constraint before treating an error as a replay. I still compare the intended payload or result if the key could be reused incorrectly.",
      "followUps": [
        "How would ON CONFLICT change the normal replay path?"
      ]
    }
  ],
  "finish": [
    {
      "construct": "tx.Commit(ctx)",
      "mechanics": "Asks PostgreSQL to complete the transaction and returns any commit error, including errors first detectable at commit.",
      "failureMode": "Return success before Commit and the caller may see a credit confirmation for work that rolled back.",
      "misconception": "Successful prior statements don't guarantee commit, and losing the connection during commit can leave the observed outcome ambiguous to the client.",
      "answer": "I treat commit as part of the operation, not cleanup. If the outcome is uncertain, a scoped idempotency key lets a safe retry determine whether it already applied.",
      "followUps": [
        "Which failures can occur at commit rather than at the UPDATE?"
      ]
    }
  ],
  "contention": [
    {
      "construct": "WaitGroup + two concurrent claims",
      "mechanics": "Both goroutines execute before the final assertion is read; the group waits for each Done.",
      "failureMode": "Add inside the goroutine or omit Done and the test can race assertion timing or hang. A sequential-only test can miss contention bugs.",
      "misconception": "Two goroutines don't guarantee their database operations overlapped at a meaningful point.",
      "answer": "I send the same claim through two goroutines and verify stored state changed once after both complete. For a deterministic contention test I'd add a barrier or otherwise control transaction overlap.",
      "followUps": [
        "What evidence proves this test exercised contention rather than just sequential replay?"
      ]
    }
  ],
  "forever": [
    {
      "construct": "for { ... }",
      "mechanics": "Repeats until a branch returns or breaks; the loop itself supplies no delay or shutdown policy.",
      "failureMode": "When work is absent or instantaneously fails, an unpaced loop can spin and hammer the queue.",
      "misconception": "A for loop does not create concurrency; a goroutine or process does that separately.",
      "answer": "I use the loop as the worker's control flow, not as a scheduler. When there's no work I block or wait with a cancellation-aware delay.",
      "followUps": [
        "How do you back off when the database disconnects?"
      ]
    }
  ],
  "worker": [
    {
      "construct": "select on ctx.Done and a job channel",
      "mechanics": "Waits until a case can proceed; receives ok=false once the job channel is closed and drained.",
      "failureMode": "Ignoring ok can process a stream of zero-value jobs after closure. Ignoring cancellation leaves the worker running on teardown.",
      "misconception": "If both cases are ready, select does not prioritize cancellation. Active work also needs to honor cancellation itself.",
      "answer": "I make an idle worker responsive to shutdown and stop when the channel closes. I pass the context into processing if a job must stop cooperatively too.",
      "followUps": [
        "What if shutdown and a queued job become ready at the same moment?"
      ]
    }
  ],
  "workers": [
    {
      "construct": "Fixed goroutine count and WaitGroup",
      "mechanics": "Starts a bounded number of workers and waits until each signals done.",
      "failureMode": "One goroutine per job has no concurrency bound and can saturate the database; missing Done can stall shutdown.",
      "misconception": "WaitGroup coordinates completion but doesn't impose a rate limit or tell workers to stop.",
      "answer": "I set concurrency based on downstream capacity and let a controlled pool pull work. The context stops the workers, and the WaitGroup waits for them to leave.",
      "followUps": [
        "How would you choose workers if each job holds one DB connection?"
      ]
    }
  ],
  "claim": [
    {
      "construct": "FOR UPDATE SKIP LOCKED",
      "mechanics": "Within a transaction, selects and locks an eligible job without waiting for rows another worker already locked.",
      "failureMode": "Without SKIP LOCKED, workers can pile up behind one row. If selection and ownership persistence are in different transactions, another worker can reclaim in the gap.",
      "misconception": "Skipping locked rows trades away a strict queue ordering guarantee; it does not create a durable lease by itself.",
      "answer": "I use row locks so workers don't elect the same eligible job in the same claim window. I persist the lease before committing the transaction that owns the row lock.",
      "followUps": [
        "How do you avoid holding the transaction open for slow job processing?"
      ]
    }
  ],
  "leaseOwner": [
    {
      "construct": "Set owner and locked_until",
      "mechanics": "Records the logical owner and reclaim deadline using PostgreSQL's clock after selection.",
      "failureMode": "Without expiry, a crashed worker can strand the job indefinitely; without a claim identifier, stale workers can be mistaken for the latest owner.",
      "misconception": "The lease is database state, not an open row lock after commit.",
      "answer": "I persist the owner and deadline before releasing the claim transaction. A later worker may reclaim after expiry, so completion must verify the specific claim.",
      "followUps": [
        "What would you change for jobs running longer than 30 seconds?"
      ]
    }
  ],
  "leaseWrite": [
    {
      "construct": "tx.Exec UPDATE jobs lease fields",
      "mechanics": "Writes the lease using bound values on the claiming transaction's connection.",
      "failureMode": "Update through the pool outside the transaction and the lock and lease can separate; ignore an update failure and the worker may act on an unclaimed job.",
      "misconception": "A lease update doesn't commit itself when called on a transaction.",
      "answer": "I store the new lease in the transaction that picked and locked the job. I only begin external processing after successful commit and confirm the intended row was updated if needed.",
      "followUps": [
        "What could you put in RETURNING to give the worker a claim token?"
      ]
    }
  ],
  "ownerSQL": [
    {
      "construct": "DELETE with id, owner and active lease predicate",
      "mechanics": "Deletes a job only when the row still matches the worker's owner and a future expiry.",
      "failureMode": "Deleting by id alone can acknowledge a reclaimed job after the current worker has taken over.",
      "misconception": "A conditional DELETE guards queue state, not an external side effect that already happened.",
      "answer": "I only acknowledge a job when its claim is still current. If the same worker ID can claim it twice, I use a per-claim identifier so an old attempt can't match the new lease.",
      "followUps": [
        "Why isn't a reusable worker hostname strong enough fencing?"
      ]
    }
  ],
  "fence": [
    {
      "construct": "Conditional Exec plus RowsAffected",
      "mechanics": "Executes an ownership-checked delete; zero affected rows means no eligible acknowledgment matched.",
      "failureMode": "Ignore the row count and a worker may report success after its lease expired or ownership changed.",
      "misconception": "This condition is not exactly-once delivery, and downstream writes need their own guard or deduplication.",
      "answer": "I accept the ack only if the lease predicate matched a row. For systems touched outside this table I'd pass a per-claim generation or enforce effect-level idempotency.",
      "followUps": [
        "How would you stop a stale worker from writing to another service?"
      ]
    }
  ],
  "requestGo": [
    {
      "construct": "r.Context()",
      "mechanics": "For an incoming request, returns the context canceled on client disconnect, certain protocol cancellation, or handler return.",
      "failureMode": "Using context.Background for request-bound queries can leave database work running after the response is abandoned.",
      "misconception": "A canceled context is a signal; libraries and operations must honor it.",
      "answer": "I propagate the request context into query calls and add a tighter deadline if needed. Work that must survive a request belongs in a separate durable job, not an accidental background query.",
      "followUps": [
        "Should a committed payment be rolled back when the client disconnects?"
      ]
    }
  ],
  "handler": [
    {
      "construct": "r.URL.Query().Get(name)",
      "mechanics": "Parses the URL's query and retrieves the first value for the key, returning empty if absent.",
      "failureMode": "Ignoring malformed or ambiguous cursor values can cause unexpected pages or a failed query.",
      "misconception": "Get does no timestamp or ID validation and does not distinguish missing from an explicit empty value.",
      "answer": "I read the raw cursor and validate its complete shape before passing typed parameters to SQL. I treat malformed cursors as client errors rather than silently starting over.",
      "followUps": [
        "How would you handle duplicated cursor query parameters?"
      ]
    }
  ],
  "pageQuery": [
    {
      "construct": "Compound keyset cursor (created_at, id)",
      "mechanics": "Selects tuples lexicographically below the last row in descending order; the unique id breaks ties on timestamps.",
      "failureMode": "Using only created_at can skip rows sharing a timestamp; mismatching filter and order can repeat or miss rows.",
      "misconception": "Keyset pagination doesn't give a consistent snapshot across multiple requests or allow arbitrary page jumps for free.",
      "answer": "I paginate on the same stable ordered pair that the query uses to sort. I index that pair and state how new or edited rows affect a later page.",
      "followUps": [
        "Which columns and sort directions would your index use?"
      ]
    }
  ],
  "identifier": [
    {
      "construct": "pgx.Identifier{\"table\"}",
      "mechanics": "Represents a SQL identifier path; pgx's copy API uses it for schema/table names rather than treating the name as a value.",
      "failureMode": "Pass schema.table as one component and it is treated as a single quoted name, not a schema plus a table.",
      "misconception": "Value bind placeholders can't replace an identifier; quoting also doesn't authorize selecting any supplied table.",
      "answer": "I pass trusted identifier components to the COPY API. If a user can choose a destination, I select it from an allowlist rather than permitting arbitrary table access.",
      "followUps": [
        "How would you express a table named players in the public schema?"
      ]
    }
  ],
  "columns": [
    {
      "construct": "[]string in COPY column order",
      "mechanics": "Provides the ordered list of destination columns; values in each source row are positional.",
      "failureMode": "Wrong order can corrupt data silently if columns share compatible types, or fail if the types differ.",
      "misconception": "COPY doesn't infer column names from the order of a Go struct.",
      "answer": "I list target columns explicitly and build each source row in that same order. I test with distinct values so a swap can't slip through unnoticed.",
      "followUps": [
        "What happens if a column with a default is omitted from the list?"
      ]
    }
  ],
  "source": [
    {
      "construct": "pgx.CopyFromRows",
      "mechanics": "Adapts an existing slice of positional rows into a CopyFromSource pgx can iterate.",
      "failureMode": "Prebuilding huge slices retains the entire batch in memory; mismatched row width can fail COPY.",
      "misconception": "The adapter does not validate your business rules or generate streaming input from the server itself.",
      "answer": "I use CopyFromRows for a bounded in-memory batch. For very large imports I use a streaming source and still validate input types and shape.",
      "followUps": [
        "How would you import ten million rows without keeping them all in memory?"
      ]
    }
  ],
  "bulk": [
    {
      "construct": "CopyFrom(ctx, table, columns, source)",
      "mechanics": "Uses PostgreSQL COPY to transfer many positional rows efficiently and returns the row count plus an error.",
      "failureMode": "An invalid row can fail the whole COPY statement. Retrying successful COPY without a plan can reinsert data.",
      "misconception": "COPY does not provide per-row ON CONFLICT behavior just because INSERT does.",
      "answer": "I choose COPY for bulk throughput and check the transferred count as well as the error. If I need deduplication or per-row validation, I stage and reconcile the data explicitly.",
      "followUps": [
        "How would you import possibly duplicated rows atomically?"
      ]
    }
  ],
  "bench": [
    {
      "construct": "for i < b.N",
      "mechanics": "Runs the operation according to the iteration count the testing package adjusts to obtain a measurement.",
      "failureMode": "Put expensive fixture initialization inside the timed loop and the results measure setup rather than the target operation.",
      "misconception": "b.N is not a fixed repeat count chosen by the benchmark author.",
      "answer": "I keep the timed loop focused on the operation I want to compare. I reset or stop the timer for setup when it isn't part of the production cost being tested.",
      "followUps": [
        "How would you benchmark a mutation without reusing an already-mutated fixture?"
      ]
    }
  ],
  "alloc": [
    {
      "construct": "b.ReportAllocs()",
      "mechanics": "Enables reporting bytes allocated and allocation count per operation for this benchmark.",
      "failureMode": "Skip allocation reporting and you can miss GC pressure even if wall time looks similar.",
      "misconception": "These metrics are per operation; they aren't a retained-heap or memory-leak report.",
      "answer": "I compare allocations alongside time because allocation churn can make a hot path more expensive under real load. A heap profile answers the different question of what remains live.",
      "followUps": [
        "What does B/op tell you that allocs/op does not?"
      ]
    }
  ],
  "benchcmd": [
    {
      "construct": "go test -bench pattern -benchmem ./package",
      "mechanics": "Runs matching benchmarks and reports allocation statistics; normal tests also run unless filtered separately.",
      "failureMode": "A pattern that doesn't match can give no benchmark results; comparing different hosts or load conditions can make a small difference misleading.",
      "misconception": "-benchmem collects memory allocation metrics, not a complete CPU or heap profile.",
      "answer": "I run the same benchmark multiple times on a controlled environment and interpret allocation and timing together. I don't use one noisy number to justify an optimization.",
      "followUps": [
        "How would you isolate benchmarks from regular tests?"
      ]
    }
  ],
  "stage": [
    {
      "construct": "FROM golang:1.24-bookworm AS builder",
      "mechanics": "Starts a build stage from a Go toolchain image and gives the stage a name for later COPY references.",
      "failureMode": "Use an incompatible toolchain and builds can fail; use this as the final image and you ship unnecessary tooling and dependencies.",
      "misconception": "Naming a build stage doesn't put its filesystem into the runtime image automatically.",
      "answer": "I compile in a toolchain stage and copy only the output needed at runtime. I pin the toolchain appropriately when I need repeatable builds.",
      "followUps": [
        "What does a digest pin add over this version tag?"
      ]
    }
  ],
  "contextDir": [
    {
      "construct": "WORKDIR and COPY . .",
      "mechanics": "Sets the working directory for later instructions and copies eligible build-context files into it, subject to .dockerignore.",
      "failureMode": "Without a .dockerignore, secrets or large local artifacts can go into the build context; copying everything before downloading deps invalidates that cache on unrelated edits.",
      "misconception": "COPY . . cannot pull arbitrary files outside the build context.",
      "answer": "I set an explicit build working directory and filter the context with .dockerignore. For better cache reuse I copy dependency manifests before the rest of the source.",
      "followUps": [
        "Why do changes to a README sometimes invalidate the later build layer?"
      ]
    }
  ],
  "static": [
    {
      "construct": "CGO_ENABLED=0 go build",
      "mechanics": "Disables cgo so packages needing C must have a pure-Go alternative or the build fails; the lesson builds a Go executable for a minimal image.",
      "failureMode": "Leave a dynamic C dependency and a scratch image can fail to start despite the file existing, because its loader or libraries are absent.",
      "misconception": "Disabling cgo does not bundle configuration, certificates, or time-zone data into the binary automatically.",
      "answer": "I disable cgo for this pure-Go container build so the runtime doesn't need a C toolchain or loader. I verify other runtime files such as CA roots separately.",
      "followUps": [
        "What would you do if a needed library requires cgo?"
      ]
    }
  ],
  "runtime": [
    {
      "construct": "FROM scratch + COPY --from",
      "mechanics": "Starts an empty final stage and copies only the built executable from the named stage.",
      "failureMode": "Omit a needed certificate or timezone file and outbound TLS or named timezone lookups can fail; there is no shell for debugging.",
      "misconception": "scratch is empty, not a Linux distribution with shell utilities.",
      "answer": "I use scratch only when I know and supply what the executable needs. A small distroless or other minimal image can be more practical if it needs standard runtime data.",
      "followUps": [
        "How would you debug a container with no shell?"
      ]
    }
  ],
  "nonroot": [
    {
      "construct": "USER UID:GID",
      "mechanics": "Sets numeric runtime user and group without requiring an account database in the image.",
      "failureMode": "Keep the root default and the process has more container privileges than needed; switch UID without setting file permissions and writes can fail.",
      "misconception": "Container nonroot is not full isolation or a replacement for limiting capabilities.",
      "answer": "I run the service as a numeric nonroot identity and make writable paths explicit. That reduces privilege while keeping the image independent of a username lookup.",
      "followUps": [
        "How would you grant this user access to a mounted data directory?"
      ]
    }
  ],
  "entry": [
    {
      "construct": "Exec-form ENTRYPOINT",
      "mechanics": "Starts the executable directly rather than through an implied shell; Docker appends default or run-provided arguments according to ENTRYPOINT/CMD rules.",
      "failureMode": "Shell form depends on a shell absent in scratch and can complicate delivering shutdown signals to the app.",
      "misconception": "Exec form does not do shell environment expansion or interpret pipes.",
      "answer": "I use exec form so the Go process is the direct container entry point and receives termination signals. I pass runtime configuration through arguments or the environment as the program expects.",
      "followUps": [
        "What happens when you supply arguments after the image name?"
      ]
    }
  ],
  "ci": [
    {
      "construct": "on push/pull_request; runs-on ubuntu-latest",
      "mechanics": "Defines workflow triggers and selects a GitHub-hosted runner image for the job.",
      "failureMode": "Wrong event configuration leaves changes untested; a rolling runner label can change available system tooling without source changes.",
      "misconception": "A workflow job does not make its result a required merge check until repository rules enforce it.",
      "answer": "I run the checks for proposed changes and relevant pushes, and I make the check required where appropriate. I pin the runner/toolchain where reproducibility matters.",
      "followUps": [
        "How would you make this check required on the default branch?"
      ]
    }
  ],
  "service": [
    {
      "construct": "CI services.postgres and health options",
      "mechanics": "Actions starts a Postgres service container for that job, publishes the port to its runner host, and uses the declared Docker health check.",
      "failureMode": "Without readiness gating the test may race database startup. If the mapped port and DATABASE_URL disagree, the process connects to the wrong endpoint or gets refused.",
      "misconception": "The CI service hostname is not automatically the right host from a runner process outside a job container.",
      "answer": "For this runner-hosted job I publish the service port and use loopback in the DSN. I gate startup on TCP readiness; the tests still prove application behavior separately.",
      "followUps": [
        "How would the hostname change if the job itself ran in a container?"
      ]
    }
  ],
  "steps": [
    {
      "construct": "checkout, setup-go, go test -race",
      "mechanics": "Checks out source, selects the Go version from go.mod, and test-compiles packages with race instrumentation while passing the local test DSN.",
      "failureMode": "Omit checkout and there's no project to build; omit the DB configuration and integration tests can fail or skip depending on the harness.",
      "misconception": "The race detector only reports exercised Go data races; it doesn't find logic races in SQL or certify untested paths.",
      "answer": "I run race-enabled tests with the intended toolchain and a real isolated test database. I also verify integration tests actually executed and use assertions for database concurrency invariants.",
      "followUps": [
        "How would you prevent a green job if the database integration tests were skipped?"
      ]
    }
  ],
  httpRequestLog: [
    {
      construct: "http.Handler wrapping the existing mux",
      mechanics: "The closure records the start time, passes the original request and writer to the next handler, and logs elapsed time after it returns. It can wrap a mux without changing its registrations.",
      failureMode: "If you omit the call to next.ServeHTTP, the routes never run. Logging request bodies or credentials can expose sensitive data.",
      misconception: "The elapsed time is time spent in the downstream handler, not when the client finished receiving the response.",
      answer: "I wrap the existing mux at server.Handler instead of changing each endpoint. I leave the response untouched, call the next handler exactly once, and log only the method and duration.",
      followUps: ["Where would you put logging if rejected authentication attempts should also be recorded?"],
    },
  ],
} satisfies NonNullable<Unit["interviewDefense"]>;
