# Candidate task: reconcile a CSV event batch

You are maintaining a small append-only event ledger. A request can be retried
after the caller loses the response. Make retries harmless without dropping
new events or partially applying a rejected batch.

Implement this Python function in the candidate file:

```python
def apply_batch(conn, source: str) -> int:
    ...
```

- `conn` is a `sqlite3.Connection` to an existing database. Its schema is
  `events(event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)`. The connection
  has no open transaction on entry; do not close it. Other rows may already exist.
- `source` is CSV text with exactly the header `event_id,amount` and zero or more
  data rows. Each row requires exactly two fields. An ID cannot be empty or whitespace-only;
  preserve its original text. An amount is ASCII digits in the range 1 through
  9223372036854775807, inclusive. Use `ValueError` for malformed input. Keep existing
  rows; preserve the supplied IDs. Header-only input is a valid no-op.
- An event with the same ID and amount as an existing row or an earlier row in
  this batch is an exact retry. Do not insert it a second time.
- The same ID with a different amount is a conflict. Raise `ValueError` if
  this happens either against existing rows or within this batch.
- On success, persist all new unique rows and return the **number of new
  rows**, excluding exact retries. On rejection, leave the database exactly as
  it was when the call began.
- Use only Python’s standard library. You may choose any implementation that
  meets the contract. The grader checks externally visible behavior, not code
  shape or SQL style.

Examples: an existing `("a", 3)` plus CSV rows `a,3` and `b,4` returns
`1` and keeps both rows. Following `b,4` with a malformed row instead raises
`ValueError` and leaves only the existing `("a", 3)`.
