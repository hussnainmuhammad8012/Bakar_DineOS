-- Phase 3 (TRANSFORMATION_PLAN): stock counts, GRN reversal support, and RLS

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'stock_count_status'
  ) THEN
    CREATE TYPE stock_count_status AS ENUM ('open', 'submitted', 'reviewed', 'approved');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS stock_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  status stock_count_status NOT NULL DEFAULT 'open',
  counted_by uuid NOT NULL,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  approved_at timestamptz
);

CREATE TABLE IF NOT EXISTS stock_count_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  stock_count_id uuid NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id),
  counted_qty numeric(14,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_count_variances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  stock_count_id uuid NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id),
  system_qty numeric(14,4) NOT NULL,
  counted_qty numeric(14,4) NOT NULL,
  variance_qty numeric(14,4) NOT NULL,
  variance_cost_pkr numeric(14,2) NOT NULL,
  adjustment_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS reversal_of_movement_id uuid REFERENCES inventory_movements(id);

CREATE INDEX IF NOT EXISTS stock_count_lines_stock_count_id_idx
  ON stock_count_lines(stock_count_id);
CREATE INDEX IF NOT EXISTS stock_count_variances_stock_count_id_idx
  ON stock_count_variances(stock_count_id);
CREATE INDEX IF NOT EXISTS inventory_movements_reversal_of_idx
  ON inventory_movements(reversal_of_movement_id);

-- Tenant RLS policies via bootstrap helper (created in 0001).
SELECT _apply_tenant_rls('stock_counts');
SELECT _apply_tenant_rls('stock_count_lines', false);
SELECT _apply_tenant_rls('stock_count_variances', false);
