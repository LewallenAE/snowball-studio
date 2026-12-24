-- Apply after 001.sql and 002.sql as the migration owner. The studio runtime role
-- needs SELECT, INSERT, UPDATE and DELETE on these three tables, but no BYPASSRLS.
BEGIN;

CREATE TABLE IF NOT EXISTS studio.mentor_threads (
  user_id text NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ticket_id text NOT NULL CHECK (char_length(ticket_id) BETWEEN 1 AND 100),
  title text NOT NULL DEFAULT 'New chat' CHECK (char_length(title) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, ticket_id, id)
);
CREATE INDEX IF NOT EXISTS mentor_threads_recent
  ON studio.mentor_threads(user_id, ticket_id, updated_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS studio.mentor_messages (
  user_id text NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  role text NOT NULL CHECK (role IN ('learner', 'mentor')),
  content text NOT NULL CHECK (
    char_length(content) BETWEEN 1 AND
      CASE WHEN role = 'learner' THEN 2000 ELSE 8000 END
  ),
  model text CHECK (model IS NULL OR char_length(model) BETWEEN 1 AND 150),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, thread_id) REFERENCES studio.mentor_threads(user_id, id)
    ON DELETE CASCADE,
  UNIQUE (user_id, thread_id, position)
);

-- The first message in an append carries its retry key; the whole append is atomic.
ALTER TABLE studio.mentor_messages ADD COLUMN IF NOT EXISTS request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS mentor_messages_retry
  ON studio.mentor_messages(user_id, thread_id, request_id)
  WHERE request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS studio.mentor_active_threads (
  user_id text NOT NULL,
  ticket_id text NOT NULL,
  thread_id uuid NOT NULL,
  PRIMARY KEY (user_id, ticket_id),
  FOREIGN KEY (user_id, ticket_id, thread_id)
    REFERENCES studio.mentor_threads(user_id, ticket_id, id) ON DELETE CASCADE
);

DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['mentor_threads', 'mentor_messages', 'mentor_active_threads'] LOOP
    EXECUTE format('ALTER TABLE studio.%I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('ALTER TABLE studio.%I FORCE ROW LEVEL SECURITY', name);
    EXECUTE format('DROP POLICY IF EXISTS own ON studio.%I', name);
    EXECUTE format(
      'CREATE POLICY own ON studio.%I USING (user_id = nullif(current_setting(''studio.uid'', true), '''')) WITH CHECK (user_id = nullif(current_setting(''studio.uid'', true), ''''))',
      name
    );
  END LOOP;
END $$;

COMMIT;
