import type { Unit } from "../types";

export default {
  "log": [
    {
      "construct": "slog.Info(\"queued\", \"id\", jobID)",
      "mechanics": "The call sends a record at Info level to the default logger. Its handler decides whether to emit it and how to encode the id attribute.",
      "failureMode": "Without a stable job ID, operators cannot isolate a single job across interleaved enqueue and completion records.",
      "misconception": "Using structured attributes does not mean the log is encoded as JSON.",
      "answer": "I keep the event name stable and pass the job ID as a separate attribute. It gives me an exact filter without logging the whole payload.",
      "followUps": [
        "What field distinguishes two attempts for the same job?"
      ]
    }
  ],
  "keyType": [
    {
      "construct": "type userKey struct{}",
      "mechanics": "This declares a new unexported named type. When context compares two interface keys, their dynamic types and values must match.",
      "failureMode": "If both middleware packages use the same string key, the most recent value can shadow the other package's value.",
      "misconception": "An empty struct still has a type; using a type alias is not the same as defining a fresh named type.",
      "answer": "I use a private named type so a key defined by another package cannot accidentally compare equal. I expose a typed accessor instead of asking callers to recreate the key.",
      "followUps": [
        "What changes if I write type userKey = struct{}?"
      ]
    }
  ],
  "keyValue": [
    {
      "construct": "key := userKey{}",
      "mechanics": "The composite literal creates a comparable empty value of userKey. A later userKey{} of that same type compares equal.",
      "failureMode": "If lookup uses another named empty struct, context reports no value even when the two structs look identical.",
      "misconception": "Each empty-struct literal is not a unique token.",
      "answer": "The key matches by type and value, not by the variable name or where I allocated it. An empty value works because this private type represents one key.",
      "followUps": [
        "How would the same package define two independent keys?"
      ]
    }
  ],
  "request": [
    {
      "construct": "ctx := r.Context()",
      "mechanics": "An inbound request context is canceled on disconnect, request cancellation, or when ServeHTTP returns. Derived contexts inherit that cancellation.",
      "failureMode": "Using Background for request-scoped SQL may leave it running and holding a pool slot after the client is gone.",
      "misconception": "Retrieving r.Context does not cancel work by itself; the operation needs to use the context.",
      "answer": "I pass the request context down so dependencies can stop when the request ends. Work that must outlive the request goes to a worker with its own deadline.",
      "followUps": [
        "When could a goroutine spawned by the handler lose this context even if the client stays connected?"
      ]
    }
  ],
  "identity": [
    {
      "construct": "context.WithValue(ctx, key, uid)",
      "mechanics": "WithValue derives a child that resolves its private key to an already verified principal while honoring the parent's cancellation.",
      "failureMode": "If an unverified request header is stored as the principal, downstream code can mistake that claim for authenticated identity.",
      "misconception": "WithValue does not authenticate or authorize and does not change the parent.",
      "answer": "I verify the principal before attaching it to the context. Handlers read it through an accessor and still check access to the requested resource.",
      "followUps": [
        "What should the accessor return when the key is absent?"
      ]
    }
  ],
  "forwardReq": [
    {
      "construct": "next.ServeHTTP(w, r.WithContext(auth))",
      "mechanics": "WithContext returns a shallow copy of the request using auth; ServeHTTP forwards that returned copy with the original response writer.",
      "failureMode": "Forwarding the original request drops the newly attached principal and may produce a missing-identity response.",
      "misconception": "WithContext neither modifies the original request nor deep-copies its body.",
      "answer": "I pass the request returned by WithContext because that is where the derived identity lives. The body is still shared, so this does not make it readable twice.",
      "followUps": [
        "What happens if a later middleware swaps in context.Background()?"
      ]
    }
  ],
  "group": [
    {
      "construct": "var loads singleflight.Group",
      "mechanics": "The zero-value group tracks work in flight by key. Only callers sharing an instance can join one another's work.",
      "failureMode": "A per-request group ensures concurrent cache misses never meet and each calls storage.",
      "misconception": "A package-level group is not a distributed coordination mechanism.",
      "answer": "I share one group for callers that can safely share loader results. It coalesces work inside this process, not across replicas.",
      "followUps": [
        "If three replicas get the same miss, how many reads can still happen?"
      ]
    }
  ],
  "flight": [
    {
      "construct": "value, err, _ := loads.Do(id, load)",
      "mechanics": "Do runs one callback for an in-flight key while overlapping callers wait for the same value and error. The last return says whether the result was shared.",
      "failureMode": "Using just an item ID can mix overlapping reads from tenants who happen to have equal item IDs.",
      "misconception": "A completed flight is not a cache entry.",
      "answer": "I coalesce only equivalent requests by scoping the key to the tenant and resource. A separate cache handles sequential requests after the flight has finished.",
      "followUps": [
        "What happens to the other waiters if the context captured by the callback is canceled?"
      ]
    }
  ],
  "bucket": [
    {
      "construct": "rate.NewLimiter(rate.Limit(10), 20)",
      "mechanics": "This creates a full 20-token bucket that refills at 10 tokens per second. Each one-event admission consumes a token.",
      "failureMode": "Building a limiter per request hands every request a fresh full bucket and defeats throttling.",
      "misconception": "Ten per second is the sustained rate, not a rigid limit for each wall-clock second.",
      "answer": "I choose the refill rate for sustained throughput and the burst for short spikes. Requests must reuse their bucket for either limit to matter.",
      "followUps": [
        "How long does the empty bucket need to regain a token?"
      ]
    }
  ],
  "client": [
    {
      "construct": "lim, ok := clients[id]",
      "mechanics": "The map membership result lets the caller reuse the existing limiter or create and publish it under one registry lock.",
      "failureMode": "Splitting lookup and creation into separate critical sections can hand out two independent starter budgets; leaving the map unlocked can also cause a race.",
      "misconception": "A limiter's concurrent safety does not make concurrent operations on its registry safe.",
      "answer": "I keep find-or-create atomic under the registry lock. That gives a client one quota within this process, not one quota across the fleet.",
      "followUps": [
        "Would you hold the registry lock while waiting for a token?"
      ]
    }
  ],
  "allow": [
    {
      "construct": "entry.Last = time.Now(); ok := lim.Allow()",
      "mechanics": "The timestamp records activity, including a denied attempt. Allow consumes a token when one is immediately available, otherwise returns false.",
      "failureMode": "Waiting on each excess request without a deadline builds a backlog instead of returning an immediate rejection.",
      "misconception": "A false result does not reserve a future token.",
      "answer": "I use Allow for an immediate admission decision and track when the client was last seen. A rejected request can get a rate-limit response without occupying a waiting slot.",
      "followUps": [
        "Should denied requests keep this entry alive under your memory budget?"
      ]
    }
  ],
  "evict": [
    {
      "construct": "now.Sub(last) > ttl; delete(seen, id); delete(clients, id)",
      "mechanics": "The sweep measures inactivity at one instant and deletes both expired records while holding the lock used by registry lookups and updates.",
      "failureMode": "Deleting only the timestamp retains the limiter; premature eviction replenishes an active client's burst when it returns.",
      "misconception": "An inactivity TTL is not a hard capacity limit on simultaneously active clients.",
      "answer": "I remove the timestamp and limiter together so the two maps stay consistent. I size the TTL knowing that recreation resets the burst budget.",
      "followUps": [
        "What if a million clients arrive during one TTL?"
      ]
    }
  ],
  "ticker": [
    {
      "construct": "tick := time.NewTicker(period); defer tick.Stop()",
      "mechanics": "NewTicker sends periodic time values for a positive interval. Stop prevents future ticks but does not close C.",
      "failureMode": "A nonpositive period panics, and a loop relying on ticker-channel closure can hang during shutdown.",
      "misconception": "Ticks are not a guaranteed job queue; a slow receiver can miss them.",
      "answer": "I let the worker own and stop its ticker. A separate cancellation signal exits the loop because Stop does not close the channel.",
      "followUps": [
        "What happens when a sweep takes longer than the period?"
      ]
    }
  ],
  "sweep": [
    {
      "construct": "select { case <-ctx.Done(): return; case now := <-tick.C: evict(now) }",
      "mechanics": "Each iteration waits for cancellation or a tick. Eviction runs synchronously before select can observe a new signal.",
      "failureMode": "Without the cancellation arm, a stopped ticker leaves the loop blocked; with a stuck eviction, even a canceled context cannot make the select run again.",
      "misconception": "Cancellation is not automatically prioritized over another ready select case.",
      "answer": "I give the loop an explicit cancellation exit. I also keep the sweep bounded so shutdown is not held up by work inside the selected branch.",
      "followUps": [
        "What happens if evict is blocked on a mutex when cancellation arrives?"
      ]
    }
  ],
  "jitter": [
    {
      "construct": "base + time.Duration(rand.Int63n(int64(spread)))",
      "mechanics": "For positive spread, this adds a uniform nonnegative draw smaller than spread, so TTL is in [base, base + spread).",
      "failureMode": "A zero or negative spread panics; an oversized spread can also violate the maximum freshness window.",
      "misconception": "The result is not centered around base and does not coalesce callers for the same key.",
      "answer": "I spread expiration across entries so a batch of writes does not create one burst of refreshes. I bound base plus spread by how stale the application can tolerate.",
      "followUps": [
        "Does this stop a stampede on a single popular missing key?"
      ]
    }
  ],
  "expiry": [
    {
      "construct": "entry.Expires = time.Now().Add(ttl)",
      "mechanics": "Add computes a deadline at insertion. The cache must explicitly compare the stored deadline with the current time on read.",
      "failureMode": "If the read path never checks Expires, it may serve stale data indefinitely. Updating it on every hit changes the policy to sliding expiration.",
      "misconception": "Assigning a Time field does not schedule deletion.",
      "answer": "I store a deadline and treat an expired entry as a cache miss. Physical cleanup can run separately from that freshness decision.",
      "followUps": [
        "Where would you update Expires if reads must not extend the TTL?"
      ]
    }
  ],
  "backoff": [
    {
      "construct": "min(base << min(attempt, 8), limit)",
      "mechanics": "The shift doubles a small positive duration per nonnegative attempt up to eight shifts, then min caps the computed ceiling.",
      "failureMode": "A large base can still overflow before the outer min evaluates, so arbitrary input sizes are not safe.",
      "misconception": "Limiting shift count alone does not guarantee the shifted duration fits.",
      "answer": "I cap exponential growth and then draw a delay below that ceiling. In production I validate the base or check the limit before multiplying to avoid overflow.",
      "followUps": [
        "What if the remaining context deadline is shorter than the delay?"
      ]
    }
  ],
  "delay": [
    {
      "construct": "time.Duration(rand.Int63n(int64(ceiling)))",
      "mechanics": "For a positive ceiling, Int63n samples uniformly in [0, ceiling) at nanosecond resolution.",
      "failureMode": "A zero or negative bound panics, and deterministic timing can make retries pile into another synchronized wave.",
      "misconception": "Full jitter can yield zero; it is not a minimum retry delay.",
      "answer": "I draw an independent delay below the capped ceiling to spread retries. The sleep still has to observe cancellation and respect the total retry budget.",
      "followUps": [
        "How would you incorporate Retry-After?"
      ]
    }
  ],
  "dlq": [
    {
      "construct": "if attempts >= limit { return deadLetter(ctx, job) }",
      "mechanics": "At the retry threshold, the branch forwards the item to a durable dead-letter adapter and returns that write's result.",
      "failureMode": "Acknowledging the original item before the dead-letter write succeeds can lose it. Repeating an uncertain write can duplicate records if the adapter has no stable key.",
      "misconception": "Dead-lettering is not a successful business result; it preserves failed work for review.",
      "answer": "I persist the exhausted item and its failure reason before acknowledging it. If quarantine fails, the queue-handling path still has the error and can preserve the original.",
      "followUps": [
        "What if you crash after persisting the dead letter but before acknowledgment?"
      ]
    }
  ],
  "dispatch": [
    {
      "construct": "exec.CommandContext(ctx, \"docker\", \"run\", …)",
      "mechanics": "CommandContext prepares a cancellation-bound Docker CLI subprocess. When run, the CLI requests a named container with the specified network, filesystem, user and resource settings.",
      "failureMode": "A timeout can terminate the client while the Docker daemon still owns a running container.",
      "misconception": "Canceling the Go command does not prove the container was removed.",
      "answer": "I give the subprocess a deadline and assign each run its own name. That lets cleanup explicitly remove or reconcile the container even if the CLI times out.",
      "followUps": [
        "How could the worker use scratch space without giving up a read-only root?"
      ]
    }
  ],
  "execute": [
    {
      "construct": "out, err := cmd.CombinedOutput()",
      "mechanics": "CombinedOutput starts the command, waits for it, and captures stdout and stderr together in memory with no byte limit. The returned error is separate from captured diagnostics.",
      "failureMode": "A noisy worker can exhaust host process memory before the call returns; truncating the returned slice is too late to bound the buffer.",
      "misconception": "A timeout limits elapsed time, not output volume.",
      "answer": "I use CombinedOutput only for known-small fixtures. General worker diagnostics go to a bounded collector that drains excess output, records truncation, and preserves the command result.",
      "followUps": [
        "How would you retain useful stderr if stdout fills the entire shared budget?"
      ]
    }
  ],
  "cleanup": [
    {
      "construct": "exec.CommandContext(cleanupCtx, \"docker\", \"rm\", \"-f\", name).Run()",
      "mechanics": "Run invokes force-removal for the named container and waits for the CLI result, bounded by a context independent from the main worker deadline.",
      "failureMode": "Reusing the expired worker context can prevent starting cleanup at all; daemon failures can also leave the workload behind.",
      "misconception": "An independent context should still have its own deadline; removal errors cannot simply be ignored.",
      "answer": "I reserve a small separate cleanup budget so a worker timeout does not cancel its own cleanup. I reconcile uncertain failures and distinguish them from an already-absent container.",
      "followUps": [
        "What state do you persist if the daemon is down when removal is attempted?"
      ]
    }
  ],
  "ready": [
    {
      "construct": "readinessProbe.httpGet",
      "mechanics": "The kubelet probes the configured HTTP path and port. Readiness failure makes the pod ordinarily ineligible for new Service traffic without restarting the container.",
      "failureMode": "An overly permissive probe can send traffic to a replica before it can serve, issuing errors during startup or rollout.",
      "misconception": "An unready signal does not restart a container or instantly end existing connections.",
      "answer": "I use readiness to decide if this replica can take traffic. A failure removes it from normal Service routing rather than killing it.",
      "followUps": [
        "Should a shared dependency outage make every replica unready or allow degraded responses?"
      ]
    }
  ],
  "live": [
    {
      "construct": "livenessProbe.httpGet",
      "mechanics": "Repeated failure of the liveness probe tells the kubelet the container should be restarted under its restart behavior.",
      "failureMode": "Checking a shared database from liveness can cause all replicas to restart through a temporary database outage.",
      "misconception": "Liveness is not a traffic-routing gate, and restarts do not repair an external outage.",
      "answer": "I reserve liveness for local failures a restart can fix, such as a stuck loop. I use startup or readiness probes for startup and serviceability concerns.",
      "followUps": [
        "Which probe would you use to accommodate a slow initial boot?"
      ]
    }
  ],
  "job": [
    {
      "construct": "backoffLimit; activeDeadlineSeconds; restartPolicy: Never",
      "mechanics": "The controller bounds failed retries with backoffLimit and caps active Job time across attempts with activeDeadlineSeconds. Never means a failed container is not restarted inside the same pod.",
      "failureMode": "With a retry limit but no overall deadline, a single hung attempt can occupy resources indefinitely without using any retries.",
      "misconception": "The active deadline doesn't reset for each replacement pod; it takes precedence over the retry limit.",
      "answer": "I cap both failed attempts and elapsed Job time. That covers both fast deterministic failures and attempts that hang without exiting.",
      "followUps": [
        "How do you make a replacement attempt safe after a partial side effect?"
      ]
    }
  ],
  "observe": [
    {
      "construct": "state, err := read(ctx, name)",
      "mechanics": "The lookup returns current observed state plus a distinct result indicating whether observation succeeded. Only known not-found establishes absence.",
      "failureMode": "Treating a permission error or timeout like not-found causes create attempts when actual state is unknown.",
      "misconception": "A failed observation does not prove the Job is missing.",
      "answer": "I separate successful reads and explicit not-found results from transient or permission errors. Unknown state gets surfaced or retried rather than guessed.",
      "followUps": [
        "If another controller creates the Job between read and create, what should you do?"
      ]
    }
  ],
  "reconcile": [
    {
      "construct": "if !exists { return create(ctx, job) }; if drift { return repair(ctx, job) }",
      "mechanics": "The pass creates on known absence, repairs observed drift, and performs no write when state already matches. Stable identity and conflict-aware adapters matter across concurrent retries.",
      "failureMode": "Unconditional create can duplicate work; replacing an already matching Job can interrupt a live or finished evaluation.",
      "misconception": "Branching on exists is not an atomic claim, and some Job fields cannot be patched in place.",
      "answer": "I make converged state a no-op and reconcile by a stable identity. On a conflict I re-read, and for immutable drift I use an explicit replacement policy.",
      "followUps": [
        "What if the matching Job has already completed successfully?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
