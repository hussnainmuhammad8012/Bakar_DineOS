-- Run once on a fresh Postgres instance before migrations.
-- Enables extensions required by the schema.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "citext";     -- case-insensitive text (email fields)
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements"; -- query performance monitoring

-- PostgreSQL roles for RLS (plan Part 3.1)
-- Passwords are rotated via Doppler in production; placeholders here for dev.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_app') THEN
    CREATE ROLE pos_app LOGIN PASSWORD 'dev_app_password';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_superadmin') THEN
    CREATE ROLE pos_superadmin LOGIN PASSWORD 'dev_superadmin_password';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_migrate') THEN
    CREATE ROLE pos_migrate LOGIN PASSWORD 'dev_migrate_password' SUPERUSER;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_readonly') THEN
    CREATE ROLE pos_readonly LOGIN PASSWORD 'dev_readonly_password';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO pos_app, pos_superadmin, pos_readonly;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_superadmin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pos_readonly;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pos_app, pos_superadmin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO pos_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO pos_app, pos_superadmin;
