-- =============================================================================
-- Migration: 023_schema_fixes.sql
-- Audit ref: docs/REBUILD_PLAN.md B-022
--
-- Schema reconciliation pass (partial):
--   1. Add 'printed' value to order_status enum (B-022 drift fix).
--   2. Add primary key constraint on audit_logs.id (bigserial had no PK).
-- =============================================================================

-- ── 1. order_status enum: add 'printed' ──────────────────────────────────────
--
-- PostgreSQL ALTER TYPE ... ADD VALUE is non-transactional: once committed the
-- new value is visible to all sessions. We use IF NOT EXISTS to stay idempotent.
-- 'printed' is inserted AFTER 'paid' to reflect the receipt-print lifecycle step.

ALTER TYPE "public"."order_status" ADD VALUE IF NOT EXISTS 'printed' AFTER 'paid';

-- ── 2. audit_logs primary key ─────────────────────────────────────────────────
--
-- The bigserial column `id` was created without an explicit PRIMARY KEY
-- constraint (Drizzle schema drift). Adding it here is safe: bigserial is
-- implicitly UNIQUE and NOT NULL, so the constraint addition cannot fail on
-- existing data.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   information_schema.table_constraints
    WHERE  table_schema    = 'public'
      AND  table_name      = 'audit_logs'
      AND  constraint_type = 'PRIMARY KEY'
  ) THEN
    ALTER TABLE audit_logs ADD PRIMARY KEY (id);
  END IF;
END
$$;
