-- =============================================================================
-- Migration: 020_database_roles.sql
-- Audit ref: docs/REBUILD_PLAN.md B-001
-- Plan ref:  IMPLEMENTATION_PLAN__1_.md §3.1
--
-- Creates the four PostgreSQL roles required for RLS-based tenant isolation:
--   pos_app         -- the API connects as this; cannot bypass RLS
--   pos_superadmin  -- superadmin-api connects as this; bypasses RLS via policy
--   pos_migrate     -- migrations only; owns tables
--   pos_readonly    -- read-only replica role for reports
--
-- Idempotent: uses DO blocks; safe to run on a DB where some/all roles exist.
-- Refuses to silently swallow errors (unlike migration 013 which uses
-- EXCEPTION WHEN undefined_object THEN NULL -- hides real misconfiguration).
-- =============================================================================

DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pos_app') THEN
    EXECUTE 'CREATE ROLE pos_app LOGIN PASSWORD ' || quote_literal(
      coalesce(current_setting('pos.app_role_password', true), 'change_me_in_doppler')
    );
    RAISE NOTICE 'Created role pos_app';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pos_superadmin') THEN
    EXECUTE 'CREATE ROLE pos_superadmin LOGIN PASSWORD ' || quote_literal(
      coalesce(current_setting('pos.superadmin_role_password', true), 'change_me_in_doppler')
    );
    RAISE NOTICE 'Created role pos_superadmin';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pos_migrate') THEN
    EXECUTE 'CREATE ROLE pos_migrate LOGIN PASSWORD ' || quote_literal(
      coalesce(current_setting('pos.migrate_role_password', true), 'change_me_in_doppler')
    );
    RAISE NOTICE 'Created role pos_migrate';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pos_readonly') THEN
    EXECUTE 'CREATE ROLE pos_readonly LOGIN PASSWORD ' || quote_literal(
      coalesce(current_setting('pos.readonly_role_password', true), 'change_me_in_doppler')
    );
    RAISE NOTICE 'Created role pos_readonly';
  END IF;
END
$do$;

-- pos_app and pos_superadmin must NOT be superusers (they must obey RLS).
ALTER ROLE pos_app NOSUPERUSER NOBYPASSRLS;
ALTER ROLE pos_superadmin NOSUPERUSER NOBYPASSRLS;
ALTER ROLE pos_readonly NOSUPERUSER NOBYPASSRLS;

-- Grants on the public schema.
GRANT USAGE ON SCHEMA public TO pos_app, pos_superadmin, pos_readonly;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_superadmin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pos_readonly;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pos_app, pos_superadmin;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO pos_readonly;

-- Default privileges so future tables created by pos_migrate inherit grants.
ALTER DEFAULT PRIVILEGES FOR ROLE pos_migrate IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pos_app, pos_superadmin;
ALTER DEFAULT PRIVILEGES FOR ROLE pos_migrate IN SCHEMA public
  GRANT SELECT ON TABLES TO pos_readonly;
ALTER DEFAULT PRIVILEGES FOR ROLE pos_migrate IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO pos_app, pos_superadmin;
ALTER DEFAULT PRIVILEGES FOR ROLE pos_migrate IN SCHEMA public
  GRANT SELECT ON SEQUENCES TO pos_readonly;
