ALTER TABLE click_events ADD COLUMN source TEXT NOT NULL DEFAULT 'unknown',
  ADD CONSTRAINT click_source_valid CHECK (source IN ('link', 'qr', 'unknown'));
