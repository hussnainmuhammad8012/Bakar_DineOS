-- =============================================================================
-- Migration: 013_security_architecture.sql
-- Part 13 — Security Architecture
-- =============================================================================

-- ─── 13.3 Audit System ────────────────────────────────────────────────────────

-- Core immutable audit_logs table (partitioned by month)
CREATE TABLE IF NOT EXISTS audit_logs (
  id            BIGSERIAL,
  tenant_id     UUID NOT NULL,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_type    TEXT NOT NULL CHECK (actor_type IN ('user','device','system','superadmin','third_party')),
  actor_id      UUID,
  outlet_id     UUID,
  module        TEXT NOT NULL,
  action        TEXT NOT NULL,
  resource_type TEXT,
  resource_id   TEXT,
  before_state  JSONB,
  after_state   JSONB,
  ip_address    INET,
  user_agent    TEXT,
  device_id     UUID,
  request_id    UUID,
  pin_override_id UUID,
  metadata      JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

-- Create initial monthly partitions (will be extended by a cron job)
CREATE TABLE IF NOT EXISTS audit_logs_2026_01 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_02 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_03 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_04 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_05 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_06 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_07 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_08 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_09 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_10 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_11 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE IF NOT EXISTS audit_logs_2026_12 PARTITION OF audit_logs
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE INDEX IF NOT EXISTS idx_audit_tenant_module_time
  ON audit_logs(tenant_id, module, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_time
  ON audit_logs(tenant_id, actor_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_resource
  ON audit_logs(tenant_id, resource_type, resource_id, occurred_at DESC);

-- Immutability: REVOKE UPDATE/DELETE from application roles
-- (Executed as superuser; will no-op if roles don't exist yet)
DO $$ BEGIN
  EXECUTE 'REVOKE UPDATE, DELETE ON audit_logs FROM pos_app';
EXCEPTION WHEN undefined_object THEN NULL;
END $$;
DO $$ BEGIN
  EXECUTE 'REVOKE UPDATE, DELETE ON audit_logs FROM pos_superadmin';
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

-- Hash chain for tamper detection
CREATE TABLE IF NOT EXISTS audit_log_chain (
  id             SERIAL PRIMARY KEY,
  partition_name TEXT NOT NULL UNIQUE,
  sha256         TEXT NOT NULL,
  prev_sha256    TEXT,
  computed_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── 13.4 License Key System ──────────────────────────────────────────────────

-- Cash drawer events (anti-fraud)
CREATE TABLE IF NOT EXISTS cash_drawer_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL,
  outlet_id   UUID NOT NULL,
  device_id   UUID,
  user_id     UUID,
  order_id    TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_authorized BOOLEAN NOT NULL DEFAULT true,
  reason      TEXT
);
CREATE INDEX IF NOT EXISTS idx_cash_drawer_outlet_time
  ON cash_drawer_events(outlet_id, occurred_at DESC);

-- ─── 13.5 Anti-Fraud Controls ─────────────────────────────────────────────────

-- Double-order prevention partial index
-- "CREATE UNIQUE INDEX uq_open_table_order ON orders(...) WHERE ..."
-- NOTE: orders table must already exist from Part 2/6
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'uq_open_table_order'
  ) THEN
    CREATE UNIQUE INDEX uq_open_table_order
      ON orders(outlet_id, table_id)
      WHERE status IN ('open','printed') AND order_type = 'dine_in' AND table_id IS NOT NULL;
  END IF;
END $$;

-- Idempotency keys (Redis-backed; this table is a fallback persistence layer)
CREATE TABLE IF NOT EXISTS idempotency_keys (
  key_hash    TEXT PRIMARY KEY,
  device_id   UUID NOT NULL,
  response    JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '24 hours'
);
CREATE INDEX IF NOT EXISTS idx_idempotency_expire
  ON idempotency_keys(expires_at);

-- Saved report + scheduled report tables (Part 14 prereqs that Part 13 audit export depends on)
CREATE TABLE IF NOT EXISTS saved_reports (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL,
  user_id     UUID NOT NULL,
  report_key  TEXT NOT NULL,
  display_name TEXT NOT NULL,
  filters     JSONB NOT NULL,
  is_shared_with_role TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scheduled_reports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL,
  saved_report_id  UUID REFERENCES saved_reports(id) ON DELETE CASCADE,
  cron_expression  TEXT NOT NULL,
  format           TEXT NOT NULL CHECK (format IN ('csv','pdf','json')),
  recipients_email TEXT[] NOT NULL DEFAULT '{}',
  recipients_whatsapp TEXT[] NOT NULL DEFAULT '{}',
  is_active        BOOLEAN NOT NULL DEFAULT true,
  next_run_at      TIMESTAMPTZ,
  last_run_at      TIMESTAMPTZ,
  last_run_ok      BOOLEAN,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_delivery_logs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL,
  scheduled_report_id UUID NOT NULL REFERENCES scheduled_reports(id) ON DELETE CASCADE,
  ran_at              TIMESTAMPTZ NOT NULL,
  duration_ms         INT,
  rows_returned       INT,
  output_url          TEXT,
  channels_sent       JSONB NOT NULL,
  ok                  BOOLEAN NOT NULL,
  error               TEXT
);
