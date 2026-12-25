"""Validate the entire batch, then compare and insert within one savepoint."""
import csv
import io
import sqlite3


def apply_batch(conn: sqlite3.Connection, source: str) -> int:
    pending: dict[str, int] = {}
    try:
        reader = csv.reader(io.StringIO(source, newline=""), strict=True)
        if next(reader, None) != ["event_id", "amount"]:
            raise ValueError("bad header")
        for row in reader:
            if len(row) != 2 or not row[0].strip() or not row[1].isascii() or not row[1].isdigit():
                raise ValueError("bad row")
            event, amount = row[0], int(row[1])
            if not 0 < amount <= 2**63 - 1 or pending.get(event, amount) != amount:
                raise ValueError("invalid amount or conflicting input")
            pending[event] = amount
    except csv.Error as error:
        raise ValueError("malformed CSV") from error

    conn.execute("SAVEPOINT fixture_batch")
    try:
        inserted = 0
        for event, amount in pending.items():
            existing = conn.execute(
                "SELECT amount FROM events WHERE event_id = ?", (event,)
            ).fetchone()
            if existing is None:
                conn.execute("INSERT INTO events VALUES (?, ?)", (event, amount))
                inserted += 1
            elif existing[0] != amount:
                raise ValueError("conflicting event")
        conn.execute("RELEASE fixture_batch")
    except BaseException:
        conn.execute("ROLLBACK TO fixture_batch")
        conn.execute("RELEASE fixture_batch")
        raise
    return inserted
