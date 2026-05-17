-- Phase 7: Offline Sync Hardening
-- GAP IDs closed: GAP-018, GAP-017, GAP-082, GAP-066

-- 1. Add 'conflict' value to order_status enum (safe: PostgreSQL enums are append-only)
-- ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'conflict';

-- 2. Add conflict resolution columns to conflict_logs
ALTER TABLE conflict_logs
  ADD COLUMN IF NOT EXISTS resolved_by uuid,
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz;

-- 3. Add index on conflict_logs for unresolved conflicts lookup
CREATE INDEX IF NOT EXISTS idx_conflict_logs_unresolved
  ON conflict_logs (tenant_id, table_name, record_id)
  WHERE resolved_at IS NULL;

-- 4. Add index on orders for conflict status lookup
CREATE INDEX IF NOT EXISTS idx_orders_conflict_status
  ON orders (tenant_id, outlet_id, status)
  WHERE status = 'conflict';
