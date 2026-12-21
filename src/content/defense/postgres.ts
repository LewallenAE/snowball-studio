import type { Unit } from "../types";

export default {
  "table": [
    {
      "construct": "CREATE TABLE players (id integer)",
      "mechanics": "CREATE TABLE registers a persistent relation in the target schema. PostgreSQL coerces writes to a signed 32-bit integer for id; this declaration has no key or generated default.",
      "failureMode": "An ID outside −2,147,483,648 through 2,147,483,647 is rejected, while duplicate and NULL IDs are accepted.",
      "misconception": "Naming a column id grants it no special behavior.",
      "answer": "I declare the storage type when I create the table. If id is meant to identify one player, I separately add a primary key and decide how the value is generated.",
      "followUps": [
        "When would you choose bigint even if the table only has a few thousand rows today?"
      ]
    }
  ],
  "key": [
    {
      "construct": "id integer PRIMARY KEY",
      "mechanics": "PostgreSQL enforces non-nullness and uniqueness and creates a unique B-tree index by default. The caller still supplies id because there is no default or identity declaration.",
      "failureMode": "A repeated id is rejected rather than letting a by-id update modify two unrelated players; a missing id also fails.",
      "misconception": "A primary key does not automatically generate a sequence or guarantee physical row order.",
      "answer": "The primary key is the database's unique, non-null row identity. Here it is just an integer, so the caller still has to supply the value.",
      "followUps": [
        "How would you generate IDs while keeping the same uniqueness guarantee?"
      ]
    }
  ],
  "insert": [
    {
      "construct": "INSERT INTO players (id) VALUES (7)",
      "mechanics": "The explicit column list maps the first expression to id. Columns not named take their defaults or NULL when no default is declared, subject to constraints.",
      "failureMode": "If a newly required column has no default, inserting only id fails; omitting the column list instead may couple values to declared column order.",
      "misconception": "VALUES does not infer destinations from names or contents inside its tuple.",
      "answer": "I name the destination columns and supply the values in that order. That decouples the insert from unrelated schema changes, though newly required fields still need a value or default.",
      "followUps": [
        "What happens to a column you omit when it has a default?"
      ]
    }
  ],
  "read": [
    {
      "construct": "SELECT id FROM players",
      "mechanics": "The query's output has one field, id, for each qualifying row. With no filter, all visible rows qualify; without ORDER BY the output order is unspecified.",
      "failureMode": "Using SELECT * can expose private fields after a migration and change the result shape seen by a positional client.",
      "misconception": "Projection does not limit how many rows are returned or promise a specific physical access plan.",
      "answer": "I select id because it is the API field I need. I add WHERE to select rows and ORDER BY only when the caller needs a guaranteed ordering.",
      "followUps": [
        "Does requesting only id automatically imply an index-only scan?"
      ]
    }
  ],
  "qual": [
    {
      "construct": "SELECT players.id FROM players",
      "mechanics": "The qualifier resolves id against the players entry in the query's FROM scope, not against other relations with that column name.",
      "failureMode": "Adding a join to another relation with id can make SELECT id ambiguous; once players is aliased as p, referring to players.id at that query level fails.",
      "misconception": "A table qualifier is not a schema qualifier and does not affect which rows qualify.",
      "answer": "I qualify columns in joins so the intended relation is explicit. If I alias players as p, I use p.id throughout that query scope.",
      "followUps": [
        "What changes if the same table is joined twice?"
      ]
    }
  ],
  "join": [
    {
      "construct": "JOIN items ON players.id = items.owner",
      "mechanics": "The inner join emits one output row per pair satisfying the equality predicate. Three items for player 7 produce three rows even if the projection only returns players.id.",
      "failureMode": "A player with no matching items is absent, and counting joined rows as players inflates the count when one player owns multiple items.",
      "misconception": "A primary key on the left does not guarantee one output row per left row in a one-to-many join.",
      "answer": "I use an inner join when only matched pairs matter. If I need one row per player who has at least one item, I can use EXISTS instead.",
      "followUps": [
        "What changes if items.owner is NULL or the player has no items?"
      ]
    }
  ],
  "left": [
    {
      "construct": "LEFT JOIN items ON players.id = items.owner",
      "mechanics": "Every player is preserved. The join emits each matching pair or one row with NULL right-side fields when no item matches the ON predicate.",
      "failureMode": "Putting items.price > 0 in WHERE removes NULL-extended rows, so players without a qualifying item disappear.",
      "misconception": "LEFT JOIN does not eliminate duplicate left IDs; preserving a side is different from enforcing one match.",
      "answer": "I put match restrictions in ON when I still need players with no qualifying items. A right-side filter in WHERE can reject the NULL-extended rows and undo that preservation.",
      "followUps": [
        "How would COUNT(*) and COUNT(items.id) differ for a player with no items?"
      ]
    }
  ],
  "big": [
    {
      "construct": "amount BIGINT",
      "mechanics": "BIGINT stores an exact signed 64-bit integer, not a floating-point value. The schema still needs to document whether amount represents cents, gold, or another unit.",
      "failureMode": "An overflowing value raises an error; using floating-point dollars instead can introduce rounding drift in a ledger.",
      "misconception": "Choosing BIGINT does not make amount non-null or stop negative values.",
      "answer": "I use bigint for an exact integer amount with a larger range than integer. I document the unit and add presence and range constraints separately.",
      "followUps": [
        "How would you model prices with fractional cents?"
      ]
    }
  ],
  "identitySQL": [
    {
      "construct": "GENERATED ALWAYS AS IDENTITY PRIMARY KEY",
      "mechanics": "PostgreSQL attaches a sequence-backed identity value used by default when id is omitted. ALWAYS rejects normal explicit values unless the insert uses an override; the primary key separately enforces uniqueness.",
      "failureMode": "Treating IDs as a gapless counter yields incorrect counts because rolled-back inserts and sequence allocation can leave gaps.",
      "misconception": "Identity alone does not guarantee uniqueness or gapless assignment.",
      "answer": "I let PostgreSQL allocate an identity value and use a primary key to enforce uniqueness. I do not infer row counts or event ordering from missing IDs.",
      "followUps": [
        "How could you import historical IDs, and what would you check afterward?"
      ]
    }
  ],
  "required": [
    {
      "construct": "ALTER TABLE players ADD COLUMN balance BIGINT NOT NULL",
      "mechanics": "This migration adds a column and requires the value to exist on every row. With no default it works on an empty table, but old rows would otherwise see NULL.",
      "failureMode": "Running the statement against a populated players table fails because existing rows violate NOT NULL.",
      "misconception": "NOT NULL does not backfill data or mean that the balance is positive.",
      "answer": "On an empty table I can add this required column directly. On a populated table I choose a correct default or stage the migration, backfill, and enforce after checking the data.",
      "followUps": [
        "How would you keep new writes from creating NULL values during a large backfill?"
      ]
    }
  ],
  "check": [
    {
      "construct": "CHECK (balance >= 0)",
      "mechanics": "The constraint rejects rows when the predicate is false, but accepts true or unknown under SQL three-valued logic. A NULL balance makes this expression unknown.",
      "failureMode": "Dropping NOT NULL lets a NULL balance through even though negative balances are still rejected.",
      "misconception": "CHECK (balance >= 0) does not imply NOT NULL.",
      "answer": "I pair CHECK with NOT NULL for a required, nonnegative balance. The check catches invalid writes regardless of which application issued them.",
      "followUps": [
        "What happens when you add this check to a table that already contains negative balances?"
      ]
    }
  ],
  "foreign": [
    {
      "construct": "player_id BIGINT NOT NULL REFERENCES players(id)",
      "mechanics": "The foreign key requires a matching unique parent key for a child player_id; NOT NULL separately disallows a missing reference. The default action does not cascade parent deletes.",
      "failureMode": "Deleting a referenced player normally fails unless children are handled or a suitable referential action is defined.",
      "misconception": "Creating the foreign key does not automatically index ledger.player_id.",
      "answer": "The foreign key keeps ledger entries attached to real players. I choose deletion behavior explicitly and evaluate a child-side index for joins and parent updates or deletes.",
      "followUps": [
        "Why can deleting a parent be slow even when its primary key is indexed?"
      ]
    }
  ],
  "text": [
    {
      "construct": "request_key TEXT NOT NULL",
      "mechanics": "TEXT stores variable-length strings without a declared character limit. NOT NULL requires an actual value but does not reject an empty string.",
      "failureMode": "Leaving the field nullable can undermine dedupe because ordinary UNIQUE constraints consider NULLs distinct; accepting blank keys can also collapse unrelated requests to the same dedupe key.",
      "misconception": "A NOT NULL text column is not the same as a nonempty, length-limited identifier.",
      "answer": "I keep a caller's request key as opaque text and require it to be present. I validate blank and oversized keys separately before enforcing uniqueness in the right scope.",
      "followUps": [
        "Should the same key with a different request body be replayed or rejected?"
      ]
    }
  ],
  "unique": [
    {
      "construct": "UNIQUE (player_id, request_key)",
      "mechanics": "A unique index enforces uniqueness of the pair, including when transactions try to insert it concurrently. Either value can recur independently in other combinations.",
      "failureMode": "Checking for existence and then inserting without the constraint lets two racing requests both create a ledger row.",
      "misconception": "Composite uniqueness does not require player_id or request_key to be unique on its own.",
      "answer": "I scope idempotency to the player and let the database arbitrate concurrent duplicates. I then check which insert won before applying the side effect.",
      "followUps": [
        "What happens if one component is nullable, and how would you enforce the intended meaning?"
      ]
    }
  ],
  "bound": [
    {
      "construct": "WHERE id = $1",
      "mechanics": "The driver sends the first argument separately from query text and PostgreSQL uses it as an expression value. Equality qualifies rows only when the comparison is true.",
      "failureMode": "Interpolating untrusted values can change the query's structure, while a bound NULL matches no rows through ordinary equality.",
      "misconception": "A bind placeholder cannot replace a table name, column name, or sort direction.",
      "answer": "I bind data so values cannot become SQL syntax and let the SQL determine which field gets compared. For dynamic identifiers I choose from a fixed allowlist rather than attempting to bind them.",
      "followUps": [
        "How would you query a nullable column when the input itself might be NULL?"
      ]
    }
  ],
  "multi": [
    {
      "construct": "INSERT INTO pairs (a, b) VALUES (1, 2)",
      "mechanics": "PostgreSQL pairs the first expression with a and the second with b. Each expression must be assignable to its declared destination type.",
      "failureMode": "A different number of values is rejected. Swapping two integer values still succeeds while corrupting the intended mapping.",
      "misconception": "Two expressions in one tuple insert two fields of one row, not two rows.",
      "answer": "I write the destination list to make the positional mapping explicit. For multiple rows I would supply more tuples of the same arity.",
      "followUps": [
        "How would you insert three rows in one statement?"
      ]
    }
  ],
  "params": [
    {
      "construct": "VALUES ($1, $2)",
      "mechanics": "The server binds the first and second supplied values to their numbered slots, then maps the resulting expressions to the ordered destination columns.",
      "failureMode": "Reversing equally typed arguments such as id and balance silently assigns each to the wrong field.",
      "misconception": "Parameterization protects query structure, not correctness of argument ordering or business meaning.",
      "answer": "I keep the SQL column list and the driver's argument order aligned. If the values share a type, I test which persisted fields received them because type checking cannot catch a swap.",
      "followUps": [
        "If you reuse $1 twice in a query, how many different values does it represent?"
      ]
    }
  ],
  "returning": [
    {
      "construct": "INSERT ... RETURNING id",
      "mechanics": "RETURNING projects fields from rows actually inserted, including values filled by defaults. The row is returned by that statement on the same connection.",
      "failureMode": "A separate SELECT max(id) can pick a row inserted by another session. Treating returned id as durable before commit can report a row that later rolls back.",
      "misconception": "RETURNING does not commit a surrounding transaction or return rows for inserts skipped by DO NOTHING.",
      "answer": "I use RETURNING to get the ID of this insert without a second lookup. I still wait for successful commit before telling the caller that a transactional write is final.",
      "followUps": [
        "What does DO NOTHING RETURNING id return on a duplicate?"
      ]
    }
  ],
  "change": [
    {
      "construct": "UPDATE players SET balance = $1 WHERE id = $2",
      "mechanics": "SET replaces the balance for matching rows with the first bound value, and the second value selects the player. The driver can report the affected count.",
      "failureMode": "Omitting WHERE updates every player; a missing player, by contrast, can result in a successful command with zero affected rows.",
      "misconception": "Successful execution does not mean a row existed or the caller was authorized to change it.",
      "answer": "I target the update by the bound key and check the affected count or use RETURNING. If I am applying a delta rather than replacing a value, I compute it in SQL or use a locked read-modify-write.",
      "followUps": [
        "How do you enforce an expected prior version without a separate SELECT?"
      ]
    }
  ],
  "delete": [
    {
      "construct": "DELETE FROM jobs WHERE id = $1",
      "mechanics": "DELETE removes visible rows satisfying the bound predicate. Foreign-key actions or triggers can reject the operation or modify related rows, according to schema.",
      "failureMode": "Dropping the WHERE deletes every visible eligible row; deleting a referenced parent can fail or cascade depending on the constraint.",
      "misconception": "Deleting by ID does not imply exactly one affected row unless the key is unique and the row exists.",
      "answer": "I use a unique, bound key to scope the delete and decide how zero affected rows should be handled. I check foreign-key policy before assuming the delete is isolated to one table.",
      "followUps": [
        "Would you make deleting an already-missing job an error or an idempotent success?"
      ]
    }
  ],
  "begin": [
    {
      "construct": "BEGIN; SELECT balance ...",
      "mechanics": "BEGIN starts a transaction on that connection and keeps subsequent statements there until completion. At default Read Committed isolation, each statement starts with a fresh snapshot rather than freezing one at BEGIN.",
      "failureMode": "Issuing pooled queries on unrelated connections breaks the transaction boundary. Leaving the transaction open can retain locks and interfere with cleanup.",
      "misconception": "A transaction alone does not serialize competing read-modify-write logic.",
      "answer": "I keep all statements on the same transaction handle. At Read Committed, I still need an atomic UPDATE or an explicit lock if I base a write on a prior read.",
      "followUps": [
        "Can two SELECTs inside this transaction see different committed balances?"
      ]
    }
  ],
  "rowlock": [
    {
      "construct": "SELECT ... FOR UPDATE",
      "mechanics": "PostgreSQL locks the existing selected rows against conflicting updates, deletes, and row locks until the transaction ends. Ordinary non-locking reads can still see the appropriate committed version.",
      "failureMode": "Autocommit releases the lock when the statement ends, so a later replacement write can still race. Selecting a nonexistent id does not reserve it.",
      "misconception": "An exclusive row lock blocks conflicting writers, not all readers and not all rows in the table.",
      "answer": "I take the lock before reading a balance I will replace and hold it until commit or rollback. If I only need to apply a delta, a single UPDATE may be simpler.",
      "followUps": [
        "What locking order would you use when transferring between two players?"
      ]
    }
  ],
  "commit": [
    {
      "construct": "UPDATE ...; COMMIT;",
      "mechanics": "The update is provisional until COMMIT ends the transaction successfully. PostgreSQL normally waits for local WAL flush before acknowledging synchronous local commit; replica guarantees depend on separately configured durability settings.",
      "failureMode": "An error can abort the transaction; a network loss during commit can leave the client unable to tell whether the change took effect.",
      "misconception": "A successful UPDATE response does not prove final commit, and an ambiguous commit is not proof of rollback.",
      "answer": "I acknowledge only after COMMIT succeeds. If the connection drops during commit, I treat the result as unknown and reconcile or retry under the same idempotency key.",
      "followUps": [
        "How would you test a lost acknowledgment without granting the same reward twice?"
      ]
    }
  ],
  "rollback": [
    {
      "construct": "ROLLBACK",
      "mechanics": "ROLLBACK ends the current transaction, discards its uncommitted writes, and releases its transaction locks. It also clears an aborted transaction so the connection can be reused safely.",
      "failureMode": "Ignoring a statement failure without rolling back leaves PostgreSQL rejecting later statements on that transaction; an open transaction can hold a row lock until cleanup.",
      "misconception": "Rollback does not undo an already-committed action or rewind nextval allocations.",
      "answer": "I make rollback the error-path default so provisional writes disappear and locks are freed. I treat external side effects and generated sequence values separately because a DB rollback cannot rewind them.",
      "followUps": [
        "When would you use a savepoint instead of rolling back everything?"
      ]
    }
  ],
  "ignore": [
    {
      "construct": "ON CONFLICT (player_id, request_key) DO NOTHING",
      "mechanics": "PostgreSQL infers a matching unique arbiter for the pair and skips the row when that conflict occurs. A successful insert and a skipped insert can both return without errors.",
      "failureMode": "Without a matching unique arbiter the statement is rejected. Granting gold unconditionally after a skipped insert still pays twice.",
      "misconception": "DO NOTHING suppresses the targeted conflict, not all unrelated constraint errors.",
      "answer": "I use the unique constraint to decide the winner, then branch on affected rows or RETURNING. I apply the reward only for an inserted ledger entry and keep both writes in one transaction.",
      "followUps": [
        "What should happen if the same key is reused with a different award?"
      ]
    }
  ],
  "upsert": [
    {
      "construct": "DO UPDATE SET count = EXCLUDED.count",
      "mechanics": "On a conflicting id, EXCLUDED refers to the candidate row, and PostgreSQL assigns its count to the existing stock row rather than inserting another row.",
      "failureMode": "If two writers are trying to increment stock, sending their stale replacement totals allows a later replacement to overwrite the earlier change.",
      "misconception": "EXCLUDED is incoming state, not the row already stored; an atomic upsert does not make a stale replacement semantically correct.",
      "answer": "I use this to replace mutable state with an incoming value. For increments I express the delta relative to the stored row in SQL instead of shipping a stale total.",
      "followUps": [
        "How would you change this upsert so replaying one request does not double-increment stock?"
      ]
    }
  ],
  "nullSQL": [
    {
      "construct": "WHERE locked_until IS NULL",
      "mechanics": "IS NULL is a nullness test and returns true when there is no timestamp. Equality with NULL instead produces unknown under ordinary SQL semantics.",
      "failureMode": "Replacing the predicate with locked_until = NULL makes never-claimed jobs disappear from the result.",
      "misconception": "An absent lease is not an epoch timestamp or a zero value.",
      "answer": "I use IS NULL to check whether a lease was assigned at all. Expiry is a different question and requires comparing a nonmissing timestamp with the clock.",
      "followUps": [
        "How does WHERE treat unknown versus false?"
      ]
    }
  ],
  "expired": [
    {
      "construct": "locked_until <= now()",
      "mechanics": "The inclusive comparison includes a lease exactly at its deadline. PostgreSQL now() returns the transaction start timestamp, not a new wall-clock value on each call.",
      "failureMode": "A transaction open for minutes can treat a lease as unexpired even after its real deadline has passed; NULL leases are not matched by the comparison.",
      "misconception": "now() is not clock_timestamp() and does not advance within a transaction.",
      "answer": "I use transaction time consistently and keep lease transactions short. I choose the time source deliberately when elapsed wall time across statements matters.",
      "followUps": [
        "When would statement_timestamp() be a better fit than now()?"
      ]
    }
  ],
  "lease": [
    {
      "construct": "locked_until IS NULL OR locked_until <= now()",
      "mechanics": "The OR covers both never-claimed rows and assigned leases whose deadline is at or before transaction time. It only determines eligibility; it does not lock or update anything.",
      "failureMode": "Dropping the expiry branch strands crashed workers' rows. Treating this SELECT alone as a claim lets two workers choose the same row.",
      "misconception": "A lease is not permanent ownership and cannot by itself stop an expired worker from completing late.",
      "answer": "I include both missing and expired leases so jobs become recoverable after a crash. I then claim atomically and guard completion with a current lease token or generation.",
      "followUps": [
        "What should happen when a slow worker completes after its lease was reassigned?"
      ]
    }
  ],
  "sortSQL": [
    {
      "construct": "ORDER BY priority",
      "mechanics": "PostgreSQL orders non-NULL priority values ascending by default and puts NULLs last for this default direction. Equal priorities have no promised relative order.",
      "failureMode": "If zero is lowest urgency in the application, this query dispatches low-urgency jobs first; equal values can also reorder between runs.",
      "misconception": "ORDER BY priority does not mean highest priority first or guarantee FIFO on ties.",
      "answer": "I define which numbers mean higher priority before picking sort direction. I add a tie-breaker like creation time and a unique ID when the order must be deterministic.",
      "followUps": [
        "How would you prioritize larger numbers while maintaining FIFO for equal priorities?"
      ]
    }
  ],
  "orderSQL": [
    {
      "construct": "ORDER BY created_at, id LIMIT 1",
      "mechanics": "The database applies a lexicographic sort, resolving equal timestamps by id, then returns at most one row. A unique id makes this ordering total for a fixed visible result set.",
      "failureMode": "Removing id can make two equal-timestamp candidates trade places between plans; omitting LIMIT makes the worker retrieve a larger result set.",
      "misconception": "A deterministic selection policy does not reserve the selected job or guarantee fairness across workers.",
      "answer": "I add the unique id to stabilize queue ordering and LIMIT to define the batch size. For concurrent workers I still need locking and a state transition to claim it.",
      "followUps": [
        "What index supports this ordering, and can strict FIFO still be guaranteed with SKIP LOCKED?"
      ]
    }
  ],
  "skip": [
    {
      "construct": "FOR UPDATE SKIP LOCKED",
      "mechanics": "For each eligible row the query tries to acquire a row lock; already conflicting row locks are skipped rather than waited on. The lock only lasts through the transaction.",
      "failureMode": "Without SKIP LOCKED, workers can pile up behind the same oldest row. If the claim update runs after COMMIT, another worker can claim the previously selected row.",
      "misconception": "SKIP LOCKED does not promise strict FIFO or a consistent reporting view, and does not bypass every kind of lock.",
      "answer": "I select and lock an available row, record the durable claim before committing, then process outside the short transaction. Skipping busy rows improves throughput but relaxes strict queue order.",
      "followUps": [
        "If the oldest row stays locked for a long time, how do you detect or mitigate starvation?"
      ]
    }
  ],
  "renew": [
    {
      "construct": "SET locked_until = now() + INTERVAL '30 seconds'",
      "mechanics": "The update writes a lease deadline 30 seconds after transaction start and becomes visible on commit. In an initial claim it is paired with the locked selection; a renewal needs an ownership condition.",
      "failureMode": "An ID-only renewal by an old worker can extend a replacement worker's lease; a long-running transaction can also commit with little lease time left.",
      "misconception": "Updating locked_until alone does not fence a stale worker or prove it owns the current lease.",
      "answer": "For claims I record a deadline while I hold the chosen row lock. For renewals and completion I also require the current owner or generation and check whether my update actually matched.",
      "followUps": [
        "What would you do if renewal returns zero affected rows?"
      ]
    }
  ],
  "descSQL": [
    {
      "construct": "ORDER BY created_at DESC, id DESC",
      "mechanics": "DESC applies only to the immediately preceding sort key. For equal created_at values, higher IDs come first; by default a descending PostgreSQL key places NULLs first.",
      "failureMode": "Omitting DESC after id yields mixed ordering; a continuation query built for two descending keys can then skip rows.",
      "misconception": "A single DESC does not reverse every column in ORDER BY.",
      "answer": "I specify the direction of each cursor field so the next-page comparator agrees with the order. I prefer non-null cursor keys or handle null placement explicitly.",
      "followUps": [
        "Why include id when timestamps appear unique in development?"
      ]
    }
  ],
  "indexSQL": [
    {
      "construct": "CREATE INDEX feed_idx ON events (created_at DESC, id DESC)",
      "mechanics": "The default B-tree stores a sortable composite key and can provide order by either scanning forward or reversing all key directions together. PostgreSQL can still choose a sequential scan and sort when cheaper.",
      "failureMode": "Without a reusable key order, the planner may sort a large input before returning a small page. Each extra index also adds write and storage cost.",
      "misconception": "A matching index can support an ordered plan but does not force the optimizer to use it.",
      "answer": "I align the composite index with the cursor order so deep page queries can seek and return a small ordered range. I then check the measured execution plan to see if the optimizer actually uses it.",
      "followUps": [
        "Can a B-tree on (created_at ASC, id ASC) serve the same two descending keys?"
      ]
    }
  ],
  "tuple": [
    {
      "construct": "WHERE (created_at, id) < ($1, $2)",
      "mechanics": "The row comparison first compares created_at; only equal first fields need id to decide the predicate. A deciding NULL yields unknown rather than a true bound.",
      "failureMode": "Using created_at < $1 AND id < $2 wrongly excludes earlier timestamps whose IDs happen to be higher than the cursor ID.",
      "misconception": "Tuple comparison is lexicographic, not a componentwise AND.",
      "answer": "I use the pair as a total ordering key: an earlier timestamp qualifies regardless of ID, and at the same timestamp only smaller IDs qualify. I keep cursor columns non-null so the comparison has a well-defined result.",
      "followUps": [
        "Can you write the equivalent predicate using OR and AND?"
      ]
    }
  ],
  "cursor": [
    {
      "construct": "Tuple boundary + matching descending ORDER BY",
      "mechanics": "Bind the last returned timestamp and id into a strict row comparison and use the same keys and directions for ordering. LIMIT bounds returned rows, and a suitable B-tree can seek to the boundary.",
      "failureMode": "Using <= repeats the cursor row; using only a timestamp drops unseen rows sharing the cursor's time. Mutating sort keys between requests can still cause skips or duplicates.",
      "misconception": "Keyset pagination does not create a stable cross-request database snapshot.",
      "answer": "I use the last returned composite key to fetch the next descending range without throwing away a deep OFFSET. I keep the keys stable and define what changes between requests are allowed.",
      "followUps": [
        "How would you handle an event whose sort key can change while the user is paging?"
      ]
    }
  ],
  "explain": [
    {
      "construct": "EXPLAIN (ANALYZE, BUFFERS)",
      "mechanics": "ANALYZE actually executes the statement and reports observed timing, row counts, and loops. BUFFERS reports block activity such as shared hits or reads, not a direct latency attribution to storage.",
      "failureMode": "Running this on DELETE performs the deletion unless safely contained. A misleading interpretation of rows per loop can undercount total work in a nested plan.",
      "misconception": "ANALYZE is not a dry run, and a shared read is not proof of a physical disk access because the operating-system cache may serve it.",
      "answer": "I start with estimates and compare them to actual rows and loops for a safe test query. I read buffer counters alongside the plan rather than assuming every read represents a disk miss.",
      "followUps": [
        "What would you investigate if the estimated row count was 10 and execution produced 200,000?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
