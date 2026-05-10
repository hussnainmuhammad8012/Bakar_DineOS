-- ============================================================
-- POS Desktop Local SQLite Schema
-- Migration: 0002 — Menu Version Support (D-003)
-- Tracked via: PRAGMA user_version = 2;
-- ============================================================

PRAGMA user_version = 2;

-- ─── Device Configuration (D-003 Requirement 21.3) ─────────────────────────
-- Stores device-specific configuration including active menu_version_id
CREATE TABLE IF NOT EXISTS device_config (
  device_id        TEXT PRIMARY KEY,
  menu_version_id  TEXT,              -- UUID of active menu version
  updated_at       INTEGER NOT NULL,  -- Unix ms
  FOREIGN KEY (device_id) REFERENCES device_meta(device_id)
);

-- ─── Menu Tables Updates ────────────────────────────────────────────────────
-- Ensure menu tables match server schema for proper sync
-- Note: Tables already exist from migration 0001, we're just ensuring compatibility

CREATE TABLE IF NOT EXISTS modifier_groups_local (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  is_required    INTEGER NOT NULL DEFAULT 0,
  min_selections INTEGER NOT NULL DEFAULT 0,
  max_selections INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS modifiers_local (
  id         TEXT PRIMARY KEY,
  group_id   TEXT NOT NULL,
  name       TEXT NOT NULL,
  price_pkr  REAL NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (group_id) REFERENCES modifier_groups_local(id)
);

CREATE INDEX IF NOT EXISTS idx_modifiers_group ON modifiers_local(group_id);

-- Add platform pricing support if not exists
-- Note: Use item_id to match existing schema from migration 0001
CREATE TABLE IF NOT EXISTS product_platform_prices_local (
  id             TEXT PRIMARY KEY,
  item_id        TEXT NOT NULL,  -- Changed from menu_item_id to match existing schema
  variant_id     TEXT,
  platform       TEXT NOT NULL CHECK (platform IN ('restaurant', 'foodpanda', 'cheetay', 'careem', 'own_app')),
  price_pkr      REAL NOT NULL,
  is_active      INTEGER NOT NULL DEFAULT 1,
  updated_at     INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000),
  FOREIGN KEY (item_id) REFERENCES menu_items_local(id)
);

CREATE INDEX IF NOT EXISTS idx_platform_prices_item ON product_platform_prices_local(item_id);
CREATE INDEX IF NOT EXISTS idx_platform_prices_platform ON product_platform_prices_local(platform);

-- Ensure outlet_menu_overrides_local exists with correct schema
-- Note: Use item_id to match existing schema from migration 0001
CREATE TABLE IF NOT EXISTS outlet_menu_overrides_local (
  id                   TEXT PRIMARY KEY,
  item_id              TEXT NOT NULL,  -- Changed from menu_item_id to match existing schema
  variant_id           TEXT,
  override_price_pkr   REAL,
  is_available         INTEGER NOT NULL DEFAULT 1,
  updated_at           INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000),
  FOREIGN KEY (item_id) REFERENCES menu_items_local(id)
);

CREATE INDEX IF NOT EXISTS idx_overrides_item ON outlet_menu_overrides_local(item_id);

-- ─── Indexes for Performance ────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_menu_items_active ON menu_items_local(is_active) WHERE is_active = 1;
CREATE INDEX IF NOT EXISTS idx_menu_categories_active ON menu_categories_local(is_active) WHERE is_active = 1;
