ALTER TABLE urls ADD COLUMN user_id UUID, ADD COLUMN guest_id UUID,
  ADD CONSTRAINT urls_single_owner CHECK (user_id IS NULL OR guest_id IS NULL);
CREATE INDEX urls_user_id_created_at_idx ON urls(user_id,created_at);
CREATE INDEX urls_guest_id_created_at_idx ON urls(guest_id,created_at);

CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  sealed TEXT NOT NULL,
  recovery BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX auth_sessions_expires_at_idx ON auth_sessions(expires_at);
CREATE INDEX auth_sessions_user_id_idx ON auth_sessions(user_id);
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE urls ENABLE ROW LEVEL SECURITY;
ALTER TABLE click_events ENABLE ROW LEVEL SECURITY;
