-- B-035: Add PIN lockout columns (if not exists)
-- B-033: Audit log hash chain table
-- B-036: Third-party webhook logs table
-- B-037: License key activation hardening
-- P-005: Data exports table

-- PIN lockout columns on users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_failed_count integer DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;

-- Audit log hash chain table (B-033)
CREATE TABLE IF NOT EXISTS audit_log_chain (
  id uuid PRIMARY KEY,
  row_count integer NOT NULL,
  sha256 text NOT NULL,
  prev_sha256 text,
  from_id uuid,
  to_id uuid,
  computed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_chain_computed_at ON audit_log_chain (computed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_chain_sha256 ON audit_log_chain (sha256);

-- Third-party webhook logs (B-036)
CREATE TABLE IF NOT EXISTS third_party_webhook_logs (
  id uuid PRIMARY KEY,
  platform text NOT NULL,
  endpoint text NOT NULL,
  method text NOT NULL DEFAULT 'POST',
  headers jsonb,
  body_snippet text,
  signature_valid boolean NOT NULL,
  failure_reason text,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_platform ON third_party_webhook_logs (platform, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_invalid ON third_party_webhook_logs (signature_valid) WHERE signature_valid = false;

-- License key hardening (B-037)
ALTER TABLE license_keys ADD COLUMN IF NOT EXISTS current_activations integer DEFAULT 0;
ALTER TABLE license_keys ADD COLUMN IF NOT EXISTS last_activated_at timestamptz;

ALTER TABLE devices ADD COLUMN IF NOT EXISTS device_fingerprint text;
ALTER TABLE devices ADD COLUMN IF NOT EXISTS activated_at timestamptz;

-- Fiscal invoices table (B-019 / B-030)
CREATE TABLE IF NOT EXISTS fiscal_invoices (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  order_id uuid NOT NULL,
  authority text NOT NULL, -- 'FBR', 'PRA', 'SRB', 'KPRA', 'BRA'
  payload jsonb NOT NULL,
  response_payload jsonb,
  response_code integer,
  status text NOT NULL DEFAULT 'pending', -- pending, submitted, failed, cancelled
  error_message text,
  submitted_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_tenant ON fiscal_invoices (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_order ON fiscal_invoices (order_id);
CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_status ON fiscal_invoices (status) WHERE status != 'submitted';

-- Data exports table (P-005)
CREATE TABLE IF NOT EXISTS data_exports (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  requested_by uuid,
  status text NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed
  row_counts jsonb,
  file_url text,
  file_size_bytes bigint,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Device push tokens (M-003)
CREATE TABLE IF NOT EXISTS device_push_tokens (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  expo_push_token text NOT NULL,
  platform text NOT NULL DEFAULT 'android', -- android, ios
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_push_tokens_user_token ON device_push_tokens (user_id, expo_push_token);

-- Superadmin audit logs (B-025)
CREATE TABLE IF NOT EXISTS superadmin_audit_logs (
  id uuid PRIMARY KEY,
  admin_id uuid NOT NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  details jsonb,
  ip_address text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_superadmin_audit_occurred ON superadmin_audit_logs (occurred_at DESC);

-- Receipt templates table (D-008)
CREATE TABLE IF NOT EXISTS receipt_templates (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  outlet_id uuid,
  name text NOT NULL DEFAULT 'Default',
  template_json jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_receipt_template_tenant ON receipt_templates (tenant_id, outlet_id) WHERE is_active = true;
