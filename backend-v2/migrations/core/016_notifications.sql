-- spec notifications N1/N3 (2026-12-04): every notice is also kept per person for 90 days (message text only, no voter data),
-- and admins' team messages are counted for the 10-a-day limit. Additive.
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT uuid_v7(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  party_constituency_id uuid REFERENCES party_constituencies(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  url text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_user_time ON notifications (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS notifications_unread ON notifications (user_id) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS notifications_created ON notifications (created_at);

CREATE TABLE IF NOT EXISTS team_messages (
  id uuid PRIMARY KEY DEFAULT uuid_v7(),
  party_constituency_id uuid NOT NULL REFERENCES party_constituencies(id) ON DELETE CASCADE,
  sent_by uuid NOT NULL REFERENCES users(id),
  audience_kind text NOT NULL CHECK (audience_kind IN ('all','zones','blocks','areas','booths','people')),
  template text,
  text text CHECK (char_length(text) <= 300),
  recipients int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS team_messages_team_time ON team_messages (party_constituency_id, created_at);
