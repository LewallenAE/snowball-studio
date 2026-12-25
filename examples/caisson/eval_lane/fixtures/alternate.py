"""Stream and insert one row at a time; roll back any partial batch on rejection."""
import csv
import io
import re
import sqlite3


def apply_batch(conn: sqlite3.Connection, source: str) -> int:
    reader = csv.reader(io.StringIO(source, newline=""), strict=True)
    conn.execute("SAVEPOINT stream_batch")
    try:
        if next(reader, None) != ["event_id", "amount"]:
            raise ValueError("bad header")
        inserted = 0
        for record in reader:
            match record:
                case [key, raw] if key.strip() and re.fullmatch(r"[0-9]+", raw):
                    amount = int(raw)
                case _:
                    raise ValueError("bad row")
            if amount < 1 or amount > 9223372036854775807:
                raise ValueError("amount outside the SQLite integer domain")
            result = conn.execute(
                "INSERT INTO events VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING",
                (key, amount),
            )
            if result.rowcount == 1:
                inserted += 1
            elif conn.execute("SELECT amount FROM events WHERE event_id = ?", (key,)).fetchone() != (amount,):
                raise ValueError("conflicting event")
        conn.execute("RELEASE stream_batch")
    except BaseException as error:
        conn.execute("ROLLBACK TO stream_batch")
        conn.execute("RELEASE stream_batch")
        if isinstance(error, csv.Error):
            raise ValueError("malformed CSV") from error
        raise
    return inserted
