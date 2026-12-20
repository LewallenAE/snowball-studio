BEGIN;
CREATE TABLE IF NOT EXISTS studio.drills (
 user_id text NOT NULL,
 id uuid DEFAULT gen_random_uuid(),
 chunk_id text NOT NULL,
 prompt text NOT NULL,
 solution text NOT NULL,
 model text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id,id)
);
CREATE INDEX IF NOT EXISTS drills_recent ON studio.drills(user_id,chunk_id,created_at DESC);
ALTER TABLE studio.drills ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.drills FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own ON studio.drills;
CREATE POLICY own ON studio.drills USING (user_id=nullif(current_setting('studio.uid',true),''))
 WITH CHECK (user_id=nullif(current_setting('studio.uid',true),''));
COMMIT;
