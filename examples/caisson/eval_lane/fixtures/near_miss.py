"""A plausible partial solution: every duplicate is treated as an exact replay."""
import csv
import io
import sqlite3


def apply_batch(conn: sqlite3.Connection, source: str) -> int:
    csv_rows = csv.reader(io.StringIO(source, newline=""), strict=True)
    if next(csv_rows, None) != ["event_id", "amount"]:
        raise ValueError("bad header")
    inserted = 0
    for key, raw in csv_rows:
        amount = int(raw)
        if not key or amount < 1:
            raise ValueError("bad row")
        row = conn.execute(
            "INSERT INTO events VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING",
            (key, amount),
        )
        inserted += row.rowcount
    conn.commit()
    return inserted
