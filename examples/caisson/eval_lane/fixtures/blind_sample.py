import csv
import io
import re
import sqlite3


def apply_batch(conn: sqlite3.Connection, source: str) -> int:
    reader = csv.reader(io.StringIO(source, newline=""), strict=True)
    pending: dict[str, int] = {}
    try:
        if next(reader, None) != ["event_id", "amount"]:
            raise ValueError("invalid CSV header")
        for row in reader:
            if len(row) != 2:
                raise ValueError("expected two fields")
            event_id, amount_text = row
            if not event_id.strip() or not re.fullmatch(r"[0-9]+", amount_text):
                raise ValueError("invalid event fields")
            significant = amount_text.lstrip("0")
            if not significant or len(significant) > 19 or (
                len(significant) == 19 and significant > "9223372036854775807"
            ):
                raise ValueError("amount out of range")
            amount = int(significant)
            if pending.setdefault(event_id, amount) != amount:
                raise ValueError("conflicting amount")
    except csv.Error as error:
        raise ValueError("malformed CSV") from error

    if not pending:
        return 0

    conn.execute("BEGIN IMMEDIATE")
    try:
        inserted = 0
        for event_id, amount in pending.items():
            existing = conn.execute(
                "SELECT amount FROM events WHERE event_id = ?", (event_id,)
            ).fetchone()
            if existing is not None:
                if existing[0] != amount:
                    raise ValueError("conflicting amount")
                continue
            conn.execute(
                "INSERT INTO events(event_id, amount) VALUES (?, ?)",
                (event_id, amount),
            )
            inserted += 1
        conn.execute("COMMIT")
    except BaseException:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise
    return inserted
