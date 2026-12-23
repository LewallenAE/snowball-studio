import type { Unit } from "../types";

export default {
  riCursor: [
    {
      construct: "rewarded_through timestamptz",
      mechanics:
        "The column stores the last accounted instant, aligned to a whole minute. The default initializes each row when it is created or backfilled by this migration.",
      failureMode:
        "Without a stored cutoff, every caller can start from the same old time. A database restart makes any in-memory substitute disappear.",
      misconception:
        "This cursor is not a last-login timestamp. It records how far rewards have been accounted, even when the cap discards some minutes.",
      answer:
        "I keep a durable, minute-aligned cursor for each player. I can then compute just the interval after that cursor, including after a process restart.",
      followUps: [
        "What happens to existing players when the migration installs its default?",
      ],
    },
  ],
  riCreditThrough: [
    {
      construct: "ACID with SELECT rewarded_through ... FOR NO KEY UPDATE",
      mechanics:
        "Read Committed uses a fresh MVCC snapshot per statement; plain reads can both see the same old cursor. FOR NO KEY UPDATE locks the player before reading the cursor; a competing claimant waits and reads the updated row. NOT NULL on rewarded_through and CHECK (gold >= 0) constrain valid state, but the locked comparison and simultaneous update preserve no-overlap (ACID consistency, not CAP consistency). The lock does not conflict with FOR KEY SHARE used by foreign-key checks.",
      failureMode:
        "Without the lock, two transactions can both read the old cursor and award the same minutes even when each uses a valid transaction and a different request key.",
      misconception:
        "Read Committed does not make an ordinary SELECT and a later UPDATE an isolated read-modify-write.",
      answer:
        "I lock the player before reading rewarded_through, then calculate from that locked value and update the cursor with the gold. That preserves the no-overlapping-credit invariant even across distinct request keys; the receipt still deduplicates replays of the same key.",
      followUps: [
        "Why choose FOR NO KEY UPDATE over FOR UPDATE here?",
        "How would you demonstrate a two-client race in a test?",
      ],
    },
    {
      construct: "FOR NO KEY UPDATE + UPDATE",
      mechanics:
        "The lock serializes writers to one player's cursor while remaining compatible with foreign-key key-share locks. At Read Committed a waiter reads the latest committed row after the first writer releases the lock.",
      failureMode:
        "Reading before taking the lock can pay stale minutes twice. Taking the stronger FOR UPDATE after two receipts hold key-share locks can introduce an upgrade deadlock.",
      misconception:
        "A unique request key cannot protect a time interval when different requests use different keys.",
      answer:
        "I lock the player before reading the interval, then advance the cursor and credit the balance in the same transaction. A later writer reads the new cursor and gets only its remaining time, or nothing.",
      followUps: [
        "What happens if an older cutoff runs after a newer one?",
        "Why advance past capped minutes rather than leave them claimable?",
      ],
    },
  ],
  riTimestampRequest: [
    {
      construct: "Receipt reservation + creditThroughTx",
      mechanics:
        "The unique constraint admits one reservation for each player/key. The credit and the finalized receipt commit together, so an aborted operation leaves neither one behind.",
      failureMode:
        "Without reservation, replaying one request at a later time can claim a new interval. Committing the receipt separately can block a retry after a failure that granted nothing.",
      misconception:
        "The key and cursor protect different boundaries: one logical request versus one shared range of time.",
      answer:
        "I use the receipt to make a request replay harmless and the player cursor to make competing intervals safe. Both rules are enforced in one DB transaction.",
      followUps: [
        "What result do you get when two different keys target the same cutoff?",
      ],
    },
  ],
  riRace: [
    {
      construct: "Broadcast start + persisted-state assertions",
      mechanics:
        "Closing the channel releases both eligible goroutines; the test reads the database only after both have reported. Both use the same fixed cutoff but different receipt keys.",
      failureMode:
        "Using the same key can give a false pass, since the receipt would suppress the second call even without cursor locking.",
      misconception:
        "A concurrent test is not proof of every interleaving. The row lock is the guarantee; the test gives regression evidence for the behavior.",
      answer:
        "I use distinct keys and check stored gold and the cursor, not just HTTP status. I also replay an old key later and use a fresh key for the next interval to prove the two safeguards are independent.",
      followUps: [
        "How would you force the second transaction to wait on the first writer during a test?",
      ],
    },
  ],
  riJobSchema: [
    {
      construct: "GENERATED ALWAYS AS IDENTITY + nullable done_at",
      mechanics:
        "Postgres allocates the job ID during insert. An unset completion timestamp means eligible for work; setting it keeps a durable completed row instead of removing the evidence.",
      failureMode:
        "Keep the queue only in RAM and a process crash loses pending requests. Use a moving cutoff instead of storing through_at and retrying changes the requested reward window.",
      misconception:
        "An identity sequence can have gaps and does not guarantee transaction commit order.",
      answer:
        "I store the player ID and trusted cutoff before any worker sees the job, then keep a completion marker after success. The generated ID orders the picker among available rows; it is not a strict FIFO commitment.",
      followUps: [
        "What index would help once completed rows outnumber pending rows?",
      ],
    },
  ],
  riJobEnqueue: [
    {
      construct: "INSERT ... VALUES ($1, $2) RETURNING id",
      mechanics:
        "Binds the player ID and trusted time as values; a single statement inserts the pending job and returns the generated identity through Scan.",
      failureMode:
        "If the insert or scan fails and the caller reports success anyway, the caller can't rely on a durable job. Letting an API caller set the cutoff can let it claim unearned time.",
      misconception:
        "RETURNING gives the job ID, not proof that any reward was processed.",
      answer:
        "An accepted job means Postgres stored the work request, not that the worker already paid it. The worker uses the cutoff the server selected and stored rather than inventing a new time on restart.",
      followUps: [
        "What do you tell the caller if the DB disconnects after insert but before the response?",
      ],
    },
  ],
  riJobStep: [
    {
      construct: "One short transaction: claim, credit, mark done",
      mechanics:
        "Read Committed takes a fresh MVCC snapshot per statement; SKIP LOCKED skips conflicting queue row locks and the player lock serializes cursor changes. The job FK requires an existing player and the required through_at cutoff is NOT NULL, but only the transactional cursor, gold and done_at transition protects against duplicate credit (ACID consistency, not CAP consistency). The worker has no separate claims ledger. Successful commit flushes WAL with default synchronous_commit and fsync; surviving container replacement also requires a persistent volume.",
      failureMode:
        "Committing the credit separately from done_at can strand or replay incomplete work. Holding the transaction open during remote calls can retain row locks and a pool connection; a retained old snapshot or transaction ID can hold back the xmin cleanup horizon, preventing VACUUM from removing dead row versions.",
      misconception:
        "One committed database effect is not one execution attempt. A sub-10 ms goal is an operational target, not a correctness boundary or a guarantee.",
      answer:
        "I keep selection, credit and acknowledgment in one short database-only transaction so recovery sees all three changes or none. For slow external work I would use a short lease and an idempotent downstream operation, or an outbox to persist the intent and retry delivery.",
      followUps: [
        "What if the process crashes just after COMMIT but before reporting success?",
        "Which costs grow when a worker holds this transaction open?",
      ],
    },
    {
      construct: "SELECT ... FOR UPDATE SKIP LOCKED",
      mechanics:
        "Takes a lock on the selected pending job inside this transaction, skipping a row currently locked by another worker. ErrNoRows means no row was available at that instant.",
      failureMode:
        "If you commit this lock before running the rest of the job without another claim mechanism, someone else can pick it up immediately.",
      misconception:
        "No rows available is not evidence the queue is permanently empty; another worker may own a lock temporarily.",
      answer:
        "I hold the job row lock only for one short transaction and skip rows other workers already hold. No available row is a normal polling outcome, not a failure or a strict FIFO promise.",
      followUps: ["Why would I use a different design for a ten-minute job?"],
    },
    {
      construct: "Credit cursor and done_at in one transaction",
      mechanics:
        "The same tx advances the player under its row lock, updates the balance, and writes the job marker. Other sessions see these changes together at commit, or neither after rollback.",
      failureMode:
        "Put acknowledgment in a later commit and a crash can leave payment and queue state disagreeing. Any external effect called in the transaction would not roll back with the SQL.",
      misconception:
        "The job row lock guards that job, not all jobs for a player. The shared cursor, independently locked in creditThroughTx, prevents overlapping credit.",
      answer:
        "I make reward calculation and acknowledgment one PostgreSQL commit because the entire effect is database-local. If a worker dies before commit, PostgreSQL rolls it back and someone else can try the same persisted cutoff.",
      followUps: [
        "Can a connection failure at commit leave the client unsure of the outcome?",
        "How would you handle an external notification after credit?",
      ],
    },
  ],
  riJobLoop: [
    {
      construct: "Cancelable polling + per-step deadline",
      mechanics:
        "Each loop iteration checks parent cancellation, gives one transaction a shorter budget, and releases that child context immediately. When no row is available, the worker waits for the ticker or shutdown.",
      failureMode:
        "Without idle pacing an empty queue causes a tight database polling loop. Accumulating deferred cancellation calls in the loop can retain resources.",
      misconception:
        "More workers do not make longer transaction lifetimes safe, and this loop stops on DB errors rather than silently retrying in a tight spin.",
      answer:
        "I bound each transaction and only poll on a timer when nothing can be claimed. The caller owns restart policy, and pending jobs remain durable when a worker stops.",
      followUps: [
        "What should change if many worker replicas become idle at once?",
      ],
    },
  ],
  riJobRecovery: [
    {
      construct: "Test subprocess + os.Exit(99) before commit",
      mechanics:
        "The test launches a real child process and triggers os.Exit only inside its pre-commit hook, after both writes; Go defers do not run in the child. The parent waits for the queue lock, reads PostgreSQL state, and launches a second process.",
      failureMode:
        "A test that returns an error can pass solely because deferred Rollback executed. Without checking exit code and stored state, it may never have reached the intended crash point.",
      misconception:
        "A successful restart process alone does not establish exactly one award; the committed balance, cursor and done row establish that for the fixture.",
      answer:
        "I crash the worker between the SQL writes and commit, where Go cleanup can't run. I check that PostgreSQL rolled both writes back, then start another worker and verify one durable credit and one completion.",
      followUps: [
        "How would you test a process crash immediately after commit instead?",
      ],
    },
  ],
  riAtomic: [
    {
      construct: "Composite claim key + gold update in one transaction",
      mechanics:
        "Atomicity commits the receipt and gold update together. ACID consistency preserves application invariants, not CAP's single-copy view across nodes: the composite primary key (player_id, request_key) is unique and makes both columns NOT NULL, the foreign key requires an existing player, award is NOT NULL, and players.gold is NOT NULL and CHECKed >= 0. Constraints alone do not prevent duplicate credit; the winning-insert guard enforces that transition. Isolation uses unique-index arbitration even at Read Committed, and default synchronous_commit and fsync flush commit WAL to persistent storage.",
      failureMode:
        "Splitting the writes lets a crash leave a receipt with no credit or a credit with no receipt. Checking that a key is absent before inserting cannot substitute for the composite key under concurrency.",
      misconception:
        "ACID does not promise one execution attempt or deduplicate different keys for the same play interval.",
      answer:
        "I let the composite primary key decide which request wins and only that insert can credit gold in the same transaction. A pre-commit crash rolls both writes back; a lost response can cause another attempt, but the same key cannot commit another award.",
      followUps: [
        "What if two different keys cover the same time interval?",
        "How do you handle a lost connection during COMMIT?",
      ],
    },
    {
      construct: "ON CONFLICT DO NOTHING plus guarded balance update",
      mechanics:
        "Inserts a uniquely scoped claim; only a statement that inserted one row proceeds to increment the existing balance before commit.",
      failureMode:
        "Crediting before winning the unique insert lets retries double-award; splitting receipt and credit across transactions can lose an award on crash.",
      misconception:
        "A concurrent duplicate does not create a second successful insertion; a different key remains a different claim.",
      answer:
        "I use the receipt insert as the gate and keep the balance update in the same transaction. That makes replay of one key a no-op and prevents a receipt from becoming durable without its balance change.",
      followUps: [
        "What happens if a duplicate arrives before the first transaction commits?",
      ],
    },
  ],
  riHTTPTest: [
    {
      construct: "httptest.NewRequest + NewRecorder + real mux",
      mechanics:
        "The test calls the same mux factory as the listener. ServeHTTP matches the method and sets the id wildcard; the recorder captures the response and the fake checks which arguments reach the grant boundary.",
      failureMode:
        "Calling the handler directly skips routing and leaves PathValue empty. Using either returned 204 as proof of one payout can hide a duplicate database write.",
      misconception:
        "A fake grant is not a persistence test and the recorder does not enforce server socket timeouts.",
      answer:
        "I test method and path handling, validation and status codes in-process. The two valid requests must carry the same key to the grant function; the Postgres replay test separately proves that only one credit was committed.",
      followUps: [
        "Why do you expect two calls to the fake grant but only one credit in Postgres?",
      ],
    },
  ],
} satisfies NonNullable<Unit["interviewDefense"]>;
