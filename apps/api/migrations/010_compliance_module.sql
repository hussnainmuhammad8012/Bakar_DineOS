-- =============================================================================
-- Migration: 010_compliance_module.sql
-- Part 10 — FBR/PRA Compliance Module
--
-- FEATURE FLAG GATED: rows are only written when fbr_compliance / pra_compliance
-- (or other provincial flags) are enabled for the tenant.
-- The schema itself is always created; the application skips writes when off.
-- =============================================================================

-- ─── Tax authorities reference table ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tax_authorities (
  code            TEXT PRIMARY KEY
    CHECK (code IN ('FBR','PRA','SRB','KPRA','BRA','ICT')),
  display_name    TEXT NOT NULL,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  default_endpoint TEXT,
  sandbox_endpoint TEXT
);

INSERT INTO tax_authorities (code, display_name, default_endpoint, sandbox_endpoint)
VALUES
  ('FBR',  'Federal Board of Revenue',        'https://gw.fbr.gov.pk',          'https://gw.fbr.gov.pk/imsp'),
  ('PRA',  'Punjab Revenue Authority',         'https://tax.punjab.gov.pk',       NULL),
  ('SRB',  'Sindh Revenue Board',              'https://srb.gov.pk',              NULL),
  ('KPRA', 'KPK Revenue Authority',            'https://kpra.gov.pk',             NULL),
  ('BRA',  'Balochistan Revenue Authority',    'https://bra.gov.pk',              NULL),
  ('ICT',  'Islamabad Capital Territory',      'https://gw.fbr.gov.pk',           NULL)
ON CONFLICT (code) DO NOTHING;

-- ─── Per-outlet authority credentials ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outlet_tax_authorities (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL,
  outlet_id           UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  authority_code      TEXT NOT NULL REFERENCES tax_authorities(code),
  registration_number TEXT NOT NULL,        -- POS ID / merchant ID
  encrypted_api_key   TEXT NOT NULL,        -- AES-256-GCM encrypted
  encrypted_api_secret TEXT,
  is_enabled          BOOLEAN NOT NULL DEFAULT false,
  use_sandbox         BOOLEAN NOT NULL DEFAULT false,
  last_test_at        TIMESTAMPTZ,
  last_test_ok        BOOLEAN,
  last_test_error     TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, authority_code)
);
CREATE INDEX IF NOT EXISTS idx_ota_tenant ON outlet_tax_authorities(tenant_id);

-- ─── Fiscal status enum ───────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'fiscal_status') THEN
    CREATE TYPE fiscal_status AS ENUM (
      'pending_local',
      'queued',
      'submitting',
      'submitted',
      'rejected',
      'retry_pending',
      'requires_manual_review',
      'abandoned',
      'cancelled',
      'partially_compliant',
      'compliance_disabled'
    );
  END IF;
END
$$;

-- ─── Fiscal invoices ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal_invoices (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  outlet_id                UUID NOT NULL,
  order_id                 TEXT NOT NULL,              -- ULID
  authority_code           TEXT NOT NULL REFERENCES tax_authorities(code),
  status                   fiscal_status NOT NULL DEFAULT 'queued',
  invoice_ref_no           TEXT NOT NULL,             -- PLT-XXXXX
  authority_invoice_number TEXT,                       -- returned by authority
  qr_payload               TEXT,
  qr_signature             TEXT,
  qr_image_url             TEXT,
  submitted_at             TIMESTAMPTZ,
  authority_response       JSONB,
  last_error               TEXT,
  retries                  INT NOT NULL DEFAULT 0,
  max_retries              INT NOT NULL DEFAULT 10,
  next_retry_at            TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (authority_code, invoice_ref_no, outlet_id)
);
CREATE INDEX IF NOT EXISTS idx_fiscal_status_retry
  ON fiscal_invoices(status, next_retry_at)
  WHERE status IN ('queued','retry_pending');
CREATE INDEX IF NOT EXISTS idx_fiscal_order  ON fiscal_invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_fiscal_tenant ON fiscal_invoices(tenant_id, created_at DESC);

-- ─── Fiscal invoice queue tracking ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fiscal_invoice_queues (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL,
  fiscal_invoice_id UUID NOT NULL REFERENCES fiscal_invoices(id) ON DELETE CASCADE,
  job_id            TEXT,               -- BullMQ job id
  attempt           INT NOT NULL DEFAULT 0,
  scheduled_for     TIMESTAMPTZ NOT NULL DEFAULT now(),
  picked_up_at      TIMESTAMPTZ,
  finished_at       TIMESTAMPTZ,
  outcome           TEXT                -- 'submitted'|'rejected'|'failed'|'abandoned'
);
CREATE INDEX IF NOT EXISTS idx_fiq_tenant_status
  ON fiscal_invoice_queues(tenant_id, fiscal_invoice_id);

-- ─── Compliance audit log ─────────────────────────────────────────────────────
-- Records when fbr_compliance / pra_compliance etc. was toggled on/off per tenant.
-- This feeds the Compliance Gap Report (Part 14).
CREATE TABLE IF NOT EXISTS compliance_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL,
  flag_name   TEXT NOT NULL,          -- 'fbr_compliance' | 'pra_compliance' | ...
  new_value   BOOLEAN NOT NULL,
  changed_by  UUID,                   -- superadmin_users.id
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reason      TEXT
);
CREATE INDEX IF NOT EXISTS idx_cal_tenant_flag ON compliance_audit_log(tenant_id, flag_name, changed_at DESC);

-- ─── Feature-flag overrides (superadmin per-client control) ──────────────────
CREATE TABLE IF NOT EXISTS client_feature_overrides (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  flag_name   TEXT NOT NULL,
  is_enabled  BOOLEAN NOT NULL,
  set_by      UUID,                   -- superadmin_users.id
  set_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  reason      TEXT,
  UNIQUE (tenant_id, flag_name)
);
CREATE INDEX IF NOT EXISTS idx_cfo_tenant ON client_feature_overrides(tenant_id);

COMMENT ON TABLE client_feature_overrides IS
  'Superadmin can enable or disable any feature flag per client. '
  'This is the highest-priority layer in the flag resolution chain. '
  'Compliance flags (fbr_compliance, pra_compliance, etc.) are OFF by default; '
  'only a superadmin insert here turns them on for a given client.';
