-- Run only on an empty installation. Retain populated tables for recovery.
BEGIN;
DO $$ BEGIN
IF EXISTS (SELECT FROM profiles) OR EXISTS (SELECT FROM character_snapshots) OR EXISTS (SELECT FROM records) THEN
 RAISE EXCEPTION 'Owner data exists. Restore to a separate database instead.';
END IF;
END $$;
DROP TABLE api_tokens, records, character_snapshots, characters, game_accounts, profiles, market_cache, request_limits;
COMMIT;
-- Reset the migration journal separately in a disposable, project-only database.
