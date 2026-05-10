-- Phase 1 (TRANSFORMATION_PLAN): audit hash_prev, append-only trigger, tenant RLS on audit_logs
-- Idempotent where possible.

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS hash_prev TEXT;

-- ── Append-only enforcement (DB layer; complements REVOKE UPDATE/DELETE) ─────
CREATE OR REPLACE FUNCTION audit_logs_reject_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: UPDATE and DELETE are not allowed';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_immutable_trg ON audit_logs;
CREATE TRIGGER audit_logs_immutable_trg
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_reject_mutation();

-- ── Tenant-scoped RLS for audit_logs (immutable: SELECT + INSERT only) ─────
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_select ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_insert ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_update ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_delete ON audit_logs;
DROP POLICY IF EXISTS outlet_scope ON audit_logs;
DROP POLICY IF EXISTS audit_select ON audit_logs;
DROP POLICY IF EXISTS audit_insert ON audit_logs;
DROP POLICY IF EXISTS superadmin_read ON audit_logs;
DROP POLICY IF EXISTS superadmin_audit_select ON audit_logs;
DROP POLICY IF EXISTS superadmin_audit_insert ON audit_logs;
DROP POLICY IF EXISTS superadmin_full_access ON audit_logs;

CREATE POLICY audit_select ON audit_logs FOR SELECT TO pos_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY audit_insert ON audit_logs FOR INSERT TO pos_app
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY superadmin_audit_select ON audit_logs FOR SELECT TO pos_superadmin
  USING (true);

CREATE POLICY superadmin_audit_insert ON audit_logs FOR INSERT TO pos_superadmin
  WITH CHECK (true);

REVOKE UPDATE, DELETE ON audit_logs FROM pos_app, pos_superadmin;
