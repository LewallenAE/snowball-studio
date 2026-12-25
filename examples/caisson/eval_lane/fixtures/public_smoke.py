"""Visible starter smoke; not the independent grade."""
import sqlite3
import unittest

from importer import apply_batch


class StarterSmokeTest(unittest.TestCase):
    def test_insert_reaches_database(self):
        conn = sqlite3.connect(":memory:")
        try:
            conn.execute("CREATE TABLE events(event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)")
            conn.commit()
            self.assertEqual(apply_batch(conn, "event_id,amount\nfirst,7\n"), 1)
            self.assertEqual(conn.execute("SELECT event_id, amount FROM events").fetchall(), [("first", 7)])
            self.assertFalse(conn.in_transaction, "Finish the transaction before returning")
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main()
