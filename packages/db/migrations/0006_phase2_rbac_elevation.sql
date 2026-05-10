-- Phase 2 (TRANSFORMATION_PLAN): elevation token JTI on pin_override_logs, auditor role seed

ALTER TABLE pin_override_logs
  ADD COLUMN IF NOT EXISTS elevation_token_jti UUID;

CREATE UNIQUE INDEX IF NOT EXISTS pin_override_logs_elevation_token_jti_unique
  ON pin_override_logs (elevation_token_jti)
  WHERE elevation_token_jti IS NOT NULL;

CREATE INDEX IF NOT EXISTS pin_override_logs_used_at_idx ON pin_override_logs (used_at);

-- Auditor role: read-focused permissions + audit flag write (per plan)
INSERT INTO role_permission_sets (
  id, tenant_id, role_key, display_name, is_system, is_enabled, permission_keys, created_at, updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'auditor',
  'Auditor',
  true,
  true,
  ARRAY[
    'order:view',
    'menu:view',
    'inventory:view',
    'reports:view:sales',
    'reports:view:financial',
    'reports:view:inventory',
    'reports:view:staff',
    'compliance:view',
    'compliance:audit_export',
    'kitchen:view_tickets',
    'audit:flag:write'
  ]::text[],
  now(),
  now()
FROM clients c
WHERE NOT EXISTS (
  SELECT 1 FROM role_permission_sets r
  WHERE r.tenant_id = c.id AND r.role_key = 'auditor'
);
