-- Drizzle runs this in one transaction. Keep locks short on a busy database.
DO $guard$
DECLARE
  tbl text;
  client text;
  app_tables constant text[] := ARRAY[
    'access_requests', 'game_links', 'oauth_states', 'api_tokens',
    'character_snapshots', 'characters', 'game_accounts', 'market_cache',
    'profiles', 'records', 'request_limits'
  ];
BEGIN
  PERFORM set_config('lock_timeout', '3s', true);
  -- Browser clients never need these rows, even for their own account.
  -- Only the trusted table owner / BYPASSRLS backend can use them.
  FOREACH tbl IN ARRAY ARRAY['access_requests','game_links','oauth_states'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS server_only ON public.%I', tbl);
    EXECUTE format('CREATE POLICY server_only ON public.%I AS RESTRICTIVE
      FOR ALL TO PUBLIC USING (false) WITH CHECK (false)', tbl);
  END LOOP;

  -- RLS alone cannot block TRUNCATE. Limit the scope to known app tables.
  FOREACH tbl IN ARRAY app_tables LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC', tbl);
  END LOOP;
  -- Embedded databases do not normally have Supabase roles.
  FOR client IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL PRIVILEGES ON TABLES FROM %I', client);
    FOREACH tbl IN ARRAY app_tables LOOP
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM %I', tbl, client);
      IF has_table_privilege(client, 'public.' || tbl,
            'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         OR has_any_column_privilege(client, 'public.' || tbl,
            'SELECT,INSERT,UPDATE,REFERENCES') THEN
        RAISE EXCEPTION 'Unexpected inherited or column privileges for % on %', client, tbl;
      END IF;
    END LOOP;
  END LOOP;
END
$guard$;
