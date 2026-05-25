-- ============================================================
-- POS Desktop Local SQLite Schema
-- Migration: 0003 — Fix Local Schemas
-- Tracked via: PRAGMA user_version = 3;
-- ============================================================

PRAGMA user_version = 3;

-- ─── Add missing columns to menu_categories_local ────────────────────────────
ALTER TABLE menu_categories_local ADD COLUMN description TEXT;
ALTER TABLE menu_categories_local ADD COLUMN image_url TEXT;
ALTER TABLE menu_categories_local ADD COLUMN color_hex TEXT;

-- ─── Add missing columns to menu_items_local ─────────────────────────────────
ALTER TABLE menu_items_local ADD COLUMN base_price_pkr REAL DEFAULT 0;
ALTER TABLE menu_items_local ADD COLUMN sku TEXT;
ALTER TABLE menu_items_local ADD COLUMN has_variants INTEGER DEFAULT 0;
ALTER TABLE menu_items_local ADD COLUMN sort_order INTEGER DEFAULT 0;

-- ─── Add missing columns to item_variants_local ──────────────────────────────
ALTER TABLE item_variants_local ADD COLUMN menu_item_id TEXT;
ALTER TABLE item_variants_local ADD COLUMN price_pkr REAL DEFAULT 0;
ALTER TABLE item_variants_local ADD COLUMN sku TEXT;
ALTER TABLE item_variants_local ADD COLUMN sort_order INTEGER DEFAULT 0;

-- ─── Add missing columns to modifier_groups_local ────────────────────────────
ALTER TABLE modifier_groups_local ADD COLUMN is_required INTEGER DEFAULT 0;
ALTER TABLE modifier_groups_local ADD COLUMN min_selections INTEGER DEFAULT 0;
ALTER TABLE modifier_groups_local ADD COLUMN max_selections INTEGER DEFAULT 1;

-- ─── Add missing columns to modifiers_local ──────────────────────────────────
ALTER TABLE modifiers_local ADD COLUMN price_pkr REAL DEFAULT 0;
ALTER TABLE modifiers_local ADD COLUMN sort_order INTEGER DEFAULT 0;

-- ─── Add missing columns to outlet_menu_overrides_local ──────────────────────
ALTER TABLE outlet_menu_overrides_local ADD COLUMN menu_item_id TEXT;

-- ─── Add missing columns to product_platform_prices_local ────────────────────
ALTER TABLE product_platform_prices_local ADD COLUMN menu_item_id TEXT;
