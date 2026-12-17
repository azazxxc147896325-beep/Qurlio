-- Local Compose database only. Never apply these demo credentials to Supabase.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'url_app') THEN
    CREATE ROLE url_app LOGIN PASSWORD 'url_local';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'analytics_app') THEN
    CREATE ROLE analytics_app LOGIN PASSWORD 'analytics_local';
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO url_app, analytics_app;
GRANT SELECT, INSERT ON urls TO url_app;
GRANT UPDATE (alias, original_url, expires_at, max_visits, quota_used) ON urls TO url_app;
GRANT SELECT, INSERT ON click_events TO analytics_app;
DROP POLICY IF EXISTS local_urls ON urls;
CREATE POLICY local_urls ON urls TO url_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS local_events ON click_events;
CREATE POLICY local_events ON click_events TO analytics_app USING (true) WITH CHECK (true);
GRANT SELECT (id, user_id, guest_id) ON urls TO analytics_app;
DROP POLICY IF EXISTS analytics_owners ON urls;
CREATE POLICY analytics_owners ON urls FOR SELECT TO analytics_app USING (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON auth_sessions TO url_app;
DROP POLICY IF EXISTS local_sessions ON auth_sessions;
CREATE POLICY local_sessions ON auth_sessions TO url_app USING (true) WITH CHECK (true);
COMMIT;
