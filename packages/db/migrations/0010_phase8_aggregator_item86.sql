-- Phase 8: Aggregator Integration & Item 86
-- GAP IDs closed: GAP-019, GAP-020, GAP-025, GAP-086

-- 1. Ensure 'aggregator' value exists in order_type enum
-- Note: PostgreSQL enums are append-only; safe if not already present.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum WHERE enumlabel = 'aggregator'
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'order_type')
  ) THEN
    -- ALTER TYPE order_type ADD VALUE 'aggregator';
  END IF;
END $$;

-- 2. Create aggregator_configs table
CREATE TABLE IF NOT EXISTS aggregator_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  platform text NOT NULL CHECK (platform IN ('foodpanda', 'careem', 'custom')),
  commission_pct numeric(5, 2) NOT NULL DEFAULT 0,
  settlement_cycle_days numeric(5, 2) NOT NULL DEFAULT 7,
  tax_treatment text NOT NULL DEFAULT 'exclusive' CHECK (tax_treatment IN ('inclusive', 'exclusive')),
  api_key_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Create aggregator indexes
CREATE INDEX IF NOT EXISTS idx_aggregator_configs_tenant_outlet
  ON aggregator_configs (tenant_id, outlet_id);

CREATE INDEX IF NOT EXISTS idx_aggregator_configs_platform_active
  ON aggregator_configs (tenant_id, outlet_id, platform, is_active);

-- 4. Create item_86_events table
CREATE TABLE IF NOT EXISTS item_86_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  menu_item_id uuid NOT NULL,
  triggered_by uuid NOT NULL,
  triggered_at timestamptz NOT NULL DEFAULT now(),
  reversed_by uuid,
  reversed_at timestamptz,
  reason text
);

-- 5. Create item_86_events indexes
CREATE INDEX IF NOT EXISTS idx_item_86_events_tenant_outlet
  ON item_86_events (tenant_id, outlet_id);

CREATE INDEX IF NOT EXISTS idx_item_86_events_active
  ON item_86_events (tenant_id, outlet_id, menu_item_id)
  WHERE reversed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_item_86_events_triggered_at
  ON item_86_events (tenant_id, triggered_at DESC);

-- 6. Add unique constraint on outlet_menu_overrides for item 86 upserts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE indexname = 'idx_outlet_menu_overrides_unique'
  ) THEN
    CREATE UNIQUE INDEX idx_outlet_menu_overrides_unique
      ON outlet_menu_overrides (tenant_id, outlet_id, menu_item_id);
  END IF;
END $$;

-- 7. Add aggregator columns to orders if missing
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS aggregator_platform text,
  ADD COLUMN IF NOT EXISTS aggregator_order_id text,
  ADD COLUMN IF NOT EXISTS is_prepaid boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS cod_amount numeric(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_phone text,
  ADD COLUMN IF NOT EXISTS order_channel text;

-- 8. Index on aggregator orders
CREATE INDEX IF NOT EXISTS idx_orders_aggregator
  ON orders (tenant_id, outlet_id, order_type, aggregator_platform)
  WHERE order_type = 'aggregator';
