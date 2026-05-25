-- =============================================================================
-- Migration: 0013_outlet_inventory_balances.sql
-- Per-outlet inventory balances, transfers/GRN tables, waste category
-- =============================================================================

BEGIN;

-- ─── Stock transfer tables (schema existed in Drizzle only) ─────────────────
DO $$ BEGIN
  CREATE TYPE stock_transfer_status AS ENUM (
    'draft', 'dispatched', 'in_transit', 'received', 'received_with_discrepancy', 'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  from_outlet_id uuid NOT NULL,
  to_outlet_id uuid NOT NULL,
  status stock_transfer_status NOT NULL DEFAULT 'draft',
  dispatched_by uuid,
  dispatched_at timestamptz,
  received_by uuid,
  received_at timestamptz,
  approved_by uuid,
  sender_wac_snapshot jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_transfer_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  transfer_id uuid NOT NULL REFERENCES stock_transfers(id),
  inventory_item_id uuid NOT NULL,
  dispatched_qty numeric(14, 4) NOT NULL,
  dispatched_wac numeric(14, 4) NOT NULL,
  received_qty numeric(14, 4),
  discrepancy_qty numeric(14, 4),
  discrepancy_resolved_by uuid,
  resolution_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── GRN records ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS grn_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  purchase_order_id uuid,
  inventory_item_id uuid NOT NULL,
  received_qty numeric(14, 4) NOT NULL,
  wac_at_grn numeric(14, 4) NOT NULL,
  unit_cost_pkr numeric(14, 4) NOT NULL,
  received_by uuid NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── Per-outlet inventory balances ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_item_outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  inventory_item_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  current_stock numeric(14, 4) NOT NULL DEFAULT 0,
  reorder_point numeric(14, 4) NOT NULL DEFAULT 0,
  reorder_qty numeric(14, 4) NOT NULL DEFAULT 0,
  wavg_cost_per_base_unit numeric(14, 4) NOT NULL DEFAULT 0,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, outlet_id, inventory_item_id)
);

CREATE INDEX IF NOT EXISTS idx_inv_item_outlets_tenant_outlet
  ON inventory_item_outlets (tenant_id, outlet_id);
CREATE INDEX IF NOT EXISTS idx_inv_item_outlets_item
  ON inventory_item_outlets (tenant_id, inventory_item_id);

-- ─── Waste / damage category ──────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE waste_category AS ENUM ('damage', 'waste', 'spoilage', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE waste_logs
  ADD COLUMN IF NOT EXISTS category waste_category NOT NULL DEFAULT 'waste';

ALTER TABLE waste_logs
  ADD COLUMN IF NOT EXISTS movement_id uuid;

-- ─── Align inventory_items columns (bootstrap vs Drizzle schema) ─────────────
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS display_name text;
UPDATE inventory_items SET display_name = name WHERE display_name IS NULL AND name IS NOT NULL;

ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS wavg_cost_per_base_unit numeric(14, 4) DEFAULT 0;
UPDATE inventory_items
  SET wavg_cost_per_base_unit = COALESCE(wavg_cost_per_base_unit, cost_per_unit, 0)
  WHERE wavg_cost_per_base_unit IS NULL OR wavg_cost_per_base_unit = 0;

ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS base_unit inventory_unit;
UPDATE inventory_items SET base_unit = unit WHERE base_unit IS NULL AND unit IS NOT NULL;

ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS stocking_unit inventory_unit;
UPDATE inventory_items SET stocking_unit = COALESCE(stocking_unit, unit, 'kg'::inventory_unit) WHERE stocking_unit IS NULL;

ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS kind text DEFAULT 'raw';
UPDATE inventory_items SET kind = 'raw' WHERE kind IS NULL;

-- ─── Backfill balances from existing inventory_items ─────────────────────────
INSERT INTO inventory_item_outlets (
  tenant_id, outlet_id, inventory_item_id, is_active,
  current_stock, reorder_point, reorder_qty, wavg_cost_per_base_unit, assigned_at
)
SELECT
  ii.tenant_id,
  COALESCE(
    (SELECT im.outlet_id FROM inventory_movements im
     WHERE im.inventory_item_id = ii.id AND im.tenant_id = ii.tenant_id
     ORDER BY im.occurred_at DESC LIMIT 1),
    (SELECT o.id FROM outlets o WHERE o.tenant_id = ii.tenant_id ORDER BY o.created_at LIMIT 1)
  ),
  ii.id,
  ii.is_active,
  ii.current_stock,
  ii.reorder_point,
  ii.reorder_qty,
  COALESCE(ii.wavg_cost_per_base_unit, ii.cost_per_unit, 0),
  now()
FROM inventory_items ii
WHERE NOT EXISTS (
  SELECT 1 FROM inventory_item_outlets io
  WHERE io.tenant_id = ii.tenant_id AND io.inventory_item_id = ii.id
)
ON CONFLICT (tenant_id, outlet_id, inventory_item_id) DO NOTHING;

-- Additional outlets that already have movements for items
INSERT INTO inventory_item_outlets (
  tenant_id, outlet_id, inventory_item_id, is_active,
  current_stock, reorder_point, reorder_qty, wavg_cost_per_base_unit, assigned_at
)
SELECT DISTINCT
  im.tenant_id,
  im.outlet_id,
  im.inventory_item_id,
  true,
  0,
  0,
  0,
  COALESCE(ii.wavg_cost_per_base_unit, ii.cost_per_unit, 0),
  now()
FROM inventory_movements im
JOIN inventory_items ii ON ii.id = im.inventory_item_id AND ii.tenant_id = im.tenant_id
WHERE NOT EXISTS (
  SELECT 1 FROM inventory_item_outlets io
  WHERE io.tenant_id = im.tenant_id
    AND io.outlet_id = im.outlet_id
    AND io.inventory_item_id = im.inventory_item_id
)
ON CONFLICT (tenant_id, outlet_id, inventory_item_id) DO NOTHING;

-- ─── RLS ─────────────────────────────────────────────────────────────────────
SELECT _apply_tenant_rls('inventory_item_outlets', true);
-- stock_transfers uses from_outlet_id/to_outlet_id (no outlet_id column)
SELECT _apply_tenant_rls('stock_transfers', false);
SELECT _apply_tenant_rls('stock_transfer_lines', false);
SELECT _apply_tenant_rls('grn_records', true);

COMMIT;
