-- =============================================================================
-- Migration: 011_inventory_recipe_module.sql
-- Part 11 — Inventory & Recipe System
-- =============================================================================

CREATE TYPE inventory_kind AS ENUM ('raw_ingredient','prepared_intermediate','finished_good','non_food','consumable');

CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID REFERENCES outlets(id) ON DELETE RESTRICT,   -- NULL for tenant-wide masters
  sku TEXT,
  display_name TEXT NOT NULL,
  display_name_ur TEXT,
  kind inventory_kind NOT NULL DEFAULT 'raw_ingredient',
  base_unit TEXT NOT NULL,
  stocking_unit TEXT NOT NULL,
  conversion_to_base NUMERIC(14,6) NOT NULL DEFAULT 1,
  current_stock NUMERIC(14,4) NOT NULL DEFAULT 0,
  reorder_point NUMERIC(14,4) NOT NULL DEFAULT 0,
  reorder_qty NUMERIC(14,4),
  is_batch_tracked BOOLEAN NOT NULL DEFAULT true,
  costing_method TEXT NOT NULL DEFAULT 'fifo' CHECK (costing_method IN ('fifo','wavg')),
  wavg_cost_per_base_unit NUMERIC(14,4) NOT NULL DEFAULT 0,
  fbr_hs_code TEXT,
  custom_conversions JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inv_items_outlet ON inventory_items(tenant_id, outlet_id, is_active);

CREATE TABLE IF NOT EXISTS ingredient_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL,
  batch_no TEXT,
  received_at TIMESTAMPTZ NOT NULL,
  expiry_date DATE,
  qty_received NUMERIC(14,4) NOT NULL,
  qty_remaining NUMERIC(14,4) NOT NULL,
  unit_cost NUMERIC(14,4) NOT NULL,
  source_purchase_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_batches_item_fifo ON ingredient_batches(inventory_item_id, received_at) WHERE qty_remaining > 0;

CREATE TYPE recipe_consumption_mode AS ENUM ('per_order','prep_batch');

CREATE TABLE IF NOT EXISTS recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  yield_quantity NUMERIC(14,4) NOT NULL DEFAULT 1,
  consumption_mode recipe_consumption_mode NOT NULL DEFAULT 'per_order',
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  recipe_id UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  base_qty NUMERIC(14,4) NOT NULL,
  unit TEXT NOT NULL,
  waste_factor_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  is_optional BOOLEAN NOT NULL DEFAULT false,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_recipe_ing_recipe ON recipe_ingredients(recipe_id);

CREATE TYPE inventory_movement_kind AS ENUM (
  'opening_stock','receipt','consumed','adjustment','waste','transfer_in','transfer_out',
  'sale_raw','reversal','recount'
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id),
  ingredient_batch_id UUID REFERENCES ingredient_batches(id),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind inventory_movement_kind NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  qty NUMERIC(14,4) NOT NULL CHECK (qty >= 0),
  cost_at_movement NUMERIC(14,4),
  source_order_id TEXT,
  source_doc_type TEXT,
  source_doc_id UUID,
  reason TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inv_move_item_time ON inventory_movements(inventory_item_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_inv_move_order ON inventory_movements(source_order_id);

CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  ntn TEXT,
  cnic TEXT,
  contact_person TEXT,
  contact_phone TEXT,
  contact_email CITEXT,
  address TEXT,
  payment_terms_days INT NOT NULL DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supplier_stalls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TYPE po_status AS ENUM ('draft','sent','partially_received','received','closed','cancelled');

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  po_number TEXT NOT NULL,
  status po_status NOT NULL DEFAULT 'draft',
  ordered_at TIMESTAMPTZ,
  expected_at TIMESTAMPTZ,
  subtotal_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, po_number)
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id),
  stall_id UUID REFERENCES supplier_stalls(id),
  qty_ordered NUMERIC(14,4) NOT NULL,
  qty_received NUMERIC(14,4) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(14,4) NOT NULL,
  line_total_pkr NUMERIC(14,2) NOT NULL
);

-- Vendor Payments & Ledger 
CREATE TABLE IF NOT EXISTS vendor_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  amount_pkr NUMERIC(14,2) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL,
  method TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendor_payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  vendor_payment_id UUID NOT NULL REFERENCES vendor_payments(id) ON DELETE CASCADE,
  purchase_order_id UUID REFERENCES purchase_orders(id),
  amount_pkr NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  occurred_at TIMESTAMPTZ NOT NULL,
  ref_type TEXT NOT NULL,            -- 'purchase_order','payment','credit_note','adjustment'
  ref_id UUID NOT NULL,
  debit_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  credit_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  running_balance_pkr NUMERIC(14,2) NOT NULL,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_vendor_ledger_supplier_time ON vendor_ledger_entries(supplier_id, occurred_at);

-- Link recipe to menu items and variants
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS recipe_id UUID REFERENCES recipes(id);
ALTER TABLE item_variants ADD COLUMN IF NOT EXISTS recipe_id UUID REFERENCES recipes(id);
ALTER TABLE modifiers ADD COLUMN IF NOT EXISTS recipe_id UUID REFERENCES recipes(id);
