-- ============================================================
-- POS Desktop Local SQLite Schema
-- Migration: 0001 — Initial local schema
-- Tracked via: PRAGMA user_version = 1;
-- Runner: main process at boot, inside a transaction.
-- Downgrade: NOT supported. App refuses if user_version > app_max_version.
--
-- Path: %APPDATA%/PosPlatform/<outlet_code>/<device_id>/pos.db
-- Encryption: SQLCipher (PBKDF2 key derived at startup)
-- Pragmas applied at open:
--   PRAGMA journal_mode=WAL;
--   PRAGMA synchronous=NORMAL;
--   PRAGMA temp_store=MEMORY;
--   PRAGMA mmap_size=67108864;
--   PRAGMA foreign_keys=ON;
-- ============================================================

PRAGMA user_version = 1;

-- ─── Device metadata (single row) ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS device_meta (
  singleton          INTEGER PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  device_id          TEXT NOT NULL,
  tenant_id          TEXT NOT NULL,
  outlet_id          TEXT NOT NULL,
  outlet_code        TEXT NOT NULL,
  license_key        TEXT NOT NULL,
  device_private_key TEXT NOT NULL,   -- ECDSA P-256 PEM, never leaves device
  device_public_key  TEXT NOT NULL,
  app_version        TEXT NOT NULL,
  last_heartbeat_at  INTEGER,         -- Unix ms
  last_sync_at       INTEGER,
  created_at         INTEGER NOT NULL DEFAULT (unixepoch('now') * 1000)
);

-- ─── Sync infrastructure ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sync_state (
  table_name          TEXT PRIMARY KEY,
  last_pulled_hlc     TEXT NOT NULL DEFAULT '0:0:00000000',
  last_pushed_hlc     TEXT NOT NULL DEFAULT '0:0:00000000',
  last_sync_at        INTEGER        -- Unix ms
);

-- Pre-populate sync_state for all pullable tables
INSERT OR IGNORE INTO sync_state (table_name) VALUES
  ('users'), ('user_role_assignments'), ('user_login_restrictions'),
  ('role_permission_sets'), ('outlets'), ('floor_tables'), ('table_sections'),
  ('registers'), ('menu_categories'), ('menu_items'), ('item_variants'),
  ('modifier_groups'), ('modifiers'), ('combo_meals'), ('combo_items'),
  ('pricing_schedules'), ('item_availability_toggles'), ('outlet_menu_overrides'),
  ('discount_rules'), ('business_days'), ('inventory_items'), ('customers'),
  ('feature_flags'), ('client_feature_overrides');

CREATE TABLE IF NOT EXISTS sync_outbox (
  id           TEXT PRIMARY KEY,       -- ULID
  table_name   TEXT NOT NULL,
  op           TEXT NOT NULL CHECK (op IN ('insert', 'update', 'delete')),
  record_id    TEXT NOT NULL,          -- ULID of affected row
  hlc          TEXT NOT NULL,
  payload_json TEXT NOT NULL,          -- JSON
  parent_id    TEXT,
  created_at   INTEGER NOT NULL,       -- Unix ms
  attempts     INTEGER NOT NULL DEFAULT 0,
  last_error   TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_hlc ON sync_outbox (hlc ASC);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON sync_outbox (attempts ASC) WHERE attempts < 10;

-- ─── Users & RBAC ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users_local (
  id                    TEXT PRIMARY KEY,  -- ULID
  tenant_id             TEXT NOT NULL,
  email                 TEXT,
  phone                 TEXT,
  full_name             TEXT NOT NULL,
  display_name          TEXT,
  avatar_url            TEXT,
  pin_hash              TEXT,
  preferred_locale      TEXT NOT NULL DEFAULT 'en-PK',
  is_active             INTEGER NOT NULL DEFAULT 1,
  is_blocked            INTEGER NOT NULL DEFAULT 0,
  blocked_at            INTEGER,
  block_reason          TEXT,
  pin_locked_until      INTEGER,
  pin_failed_count      INTEGER NOT NULL DEFAULT 0,
  hlc_timestamp         TEXT,
  synced_at             INTEGER
);

CREATE TABLE IF NOT EXISTS role_permission_sets_local (
  id              TEXT PRIMARY KEY,
  tenant_id       TEXT NOT NULL,
  role_key        TEXT NOT NULL,
  display_name    TEXT NOT NULL,
  permission_keys TEXT NOT NULL,  -- JSON array
  is_enabled      INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_role_assignments_local (
  id       TEXT PRIMARY KEY,
  user_id  TEXT NOT NULL REFERENCES users_local(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_login_restrictions_local (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users_local(id) ON DELETE CASCADE,
  day_of_week      INTEGER NOT NULL,
  allowed_from_pkt TEXT NOT NULL,
  allowed_to_pkt   TEXT NOT NULL,
  crosses_midnight INTEGER NOT NULL DEFAULT 0
);

-- ─── Outlet & Floor ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outlets_local (
  id              TEXT PRIMARY KEY,
  tenant_id       TEXT NOT NULL,
  name            TEXT NOT NULL,
  code            TEXT NOT NULL,
  address         TEXT,
  time_zone       TEXT NOT NULL DEFAULT 'Asia/Karachi',
  hlc_timestamp   TEXT,
  synced_at       INTEGER
);

CREATE TABLE IF NOT EXISTS table_sections_local (
  id       TEXT PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  name     TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS floor_tables_local (
  id          TEXT PRIMARY KEY,
  outlet_id   TEXT NOT NULL,
  section_id  TEXT REFERENCES table_sections_local(id),
  table_number TEXT NOT NULL,
  capacity    INTEGER,
  status      TEXT NOT NULL DEFAULT 'available',
  hlc_timestamp TEXT,
  synced_at   INTEGER
);

CREATE TABLE IF NOT EXISTS registers_local (
  id                    TEXT PRIMARY KEY,
  outlet_id             TEXT NOT NULL,
  name                  TEXT NOT NULL,
  current_bill_number   INTEGER NOT NULL DEFAULT 1
);

-- ─── Menu ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS menu_categories_local (
  id          TEXT PRIMARY KEY,
  outlet_id   TEXT,
  name        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS menu_items_local (
  id                TEXT PRIMARY KEY,
  category_id       TEXT REFERENCES menu_categories_local(id),
  name              TEXT NOT NULL,
  description       TEXT,
  base_price        REAL NOT NULL DEFAULT 0,
  image_url         TEXT,
  is_active         INTEGER NOT NULL DEFAULT 1,
  is_available      INTEGER NOT NULL DEFAULT 1,
  tax_rate          REAL NOT NULL DEFAULT 0,
  menu_version_id   TEXT,
  hlc_timestamp     TEXT,
  synced_at         INTEGER
);

CREATE TABLE IF NOT EXISTS item_variants_local (
  id          TEXT PRIMARY KEY,
  item_id     TEXT NOT NULL REFERENCES menu_items_local(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  price_delta REAL NOT NULL DEFAULT 0,
  is_default  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS modifier_groups_local (
  id        TEXT PRIMARY KEY,
  item_id   TEXT REFERENCES menu_items_local(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  min_select INTEGER NOT NULL DEFAULT 0,
  max_select INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS modifiers_local (
  id           TEXT PRIMARY KEY,
  group_id     TEXT NOT NULL REFERENCES modifier_groups_local(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  price        REAL NOT NULL DEFAULT 0,
  is_available INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS item_availability_toggles_local (
  id          TEXT PRIMARY KEY,
  item_id     TEXT NOT NULL,
  outlet_id   TEXT NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 1,
  hlc_timestamp TEXT
);

-- ─── Business Day & Cash ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS business_days_local (
  id          TEXT PRIMARY KEY,
  outlet_id   TEXT NOT NULL,
  date        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  opened_at   INTEGER,
  closed_at   INTEGER,
  hlc_timestamp TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_day_outlet_date ON business_days_local (outlet_id, date);

CREATE TABLE IF NOT EXISTS daily_cash_books_local (
  id              TEXT PRIMARY KEY,
  business_day_id TEXT NOT NULL REFERENCES business_days_local(id),
  opening_cash    REAL NOT NULL DEFAULT 0,
  closing_cash    REAL,
  is_closed       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cash_book_entries_local (
  id              TEXT PRIMARY KEY,
  cash_book_id    TEXT NOT NULL REFERENCES daily_cash_books_local(id),
  amount          REAL NOT NULL,
  type            TEXT NOT NULL,
  description     TEXT,
  hlc             TEXT NOT NULL,
  sync_status     TEXT NOT NULL DEFAULT 'pending',
  created_at      INTEGER NOT NULL
);

-- ─── Orders ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders_local (
  id              TEXT PRIMARY KEY,   -- ULID
  tenant_id       TEXT NOT NULL,
  outlet_id       TEXT NOT NULL,
  business_day_id TEXT REFERENCES business_days_local(id),
  register_id     TEXT REFERENCES registers_local(id),
  user_id         TEXT REFERENCES users_local(id),
  table_id        TEXT REFERENCES floor_tables_local(id),
  order_type      TEXT NOT NULL DEFAULT 'dine_in',
  status          TEXT NOT NULL DEFAULT 'open',
  bill_number     INTEGER,
  subtotal        REAL NOT NULL DEFAULT 0,
  tax_amount      REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  total_pkr       REAL NOT NULL DEFAULT 0,
  customer_id     TEXT,
  notes           TEXT,
  device_id       TEXT NOT NULL,
  hlc_timestamp   TEXT NOT NULL,
  sync_status     TEXT NOT NULL DEFAULT 'pending',
  synced_at       INTEGER,
  clock_skewed    INTEGER NOT NULL DEFAULT 0,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_local_status ON orders_local (status, outlet_id);
CREATE INDEX IF NOT EXISTS idx_orders_local_sync ON orders_local (sync_status) WHERE sync_status = 'pending';

CREATE TABLE IF NOT EXISTS order_items_local (
  id          TEXT PRIMARY KEY,  -- ULID
  order_id    TEXT NOT NULL REFERENCES orders_local(id) ON DELETE CASCADE,
  item_id     TEXT NOT NULL,
  variant_id  TEXT,
  name        TEXT NOT NULL,
  quantity    INTEGER NOT NULL DEFAULT 1,
  unit_price  REAL NOT NULL,
  tax_rate    REAL NOT NULL DEFAULT 0,
  subtotal    REAL NOT NULL,
  notes       TEXT,
  hlc_timestamp TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS order_item_modifiers_local (
  id            TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL REFERENCES order_items_local(id) ON DELETE CASCADE,
  modifier_id   TEXT NOT NULL,
  name          TEXT NOT NULL,
  price         REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS order_status_history_local (
  id        TEXT PRIMARY KEY,
  order_id  TEXT NOT NULL REFERENCES orders_local(id) ON DELETE CASCADE,
  status    TEXT NOT NULL,
  user_id   TEXT,
  note      TEXT,
  hlc       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hold_orders_local (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES orders_local(id) ON DELETE CASCADE,
  reason      TEXT,
  held_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS order_discounts_local (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders_local(id) ON DELETE CASCADE,
  discount_type TEXT NOT NULL,
  amount       REAL NOT NULL,
  applied_by   TEXT REFERENCES users_local(id),
  hlc          TEXT NOT NULL
);

-- ─── Payments ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS payments_local (
  id             TEXT PRIMARY KEY,  -- ULID
  order_id       TEXT NOT NULL REFERENCES orders_local(id),
  method         TEXT NOT NULL,
  amount         REAL NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending',
  received_by    TEXT REFERENCES users_local(id),
  hlc_timestamp  TEXT NOT NULL,
  sync_status    TEXT NOT NULL DEFAULT 'pending',
  created_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cash_drawer_sessions_local (
  id            TEXT PRIMARY KEY,
  outlet_id     TEXT NOT NULL,
  register_id   TEXT,
  opened_by     TEXT REFERENCES users_local(id),
  opening_float REAL NOT NULL DEFAULT 0,
  closing_float REAL,
  status        TEXT NOT NULL DEFAULT 'open',
  hlc_timestamp TEXT NOT NULL,
  sync_status   TEXT NOT NULL DEFAULT 'pending',
  opened_at     INTEGER NOT NULL,
  closed_at     INTEGER
);

CREATE TABLE IF NOT EXISTS cash_drawer_events_local (
  id          TEXT PRIMARY KEY,
  session_id  TEXT NOT NULL REFERENCES cash_drawer_sessions_local(id),
  event_type  TEXT NOT NULL,
  amount      REAL NOT NULL DEFAULT 0,
  triggered_by TEXT REFERENCES users_local(id),
  hlc         TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending'
);

-- ─── Voids & Refunds ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS voids_local (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES orders_local(id),
  reason      TEXT NOT NULL,
  voided_by   TEXT REFERENCES users_local(id),
  approved_by TEXT REFERENCES users_local(id),
  override_jti TEXT,
  hlc         TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS refunds_local (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders_local(id),
  amount       REAL NOT NULL,
  method       TEXT NOT NULL,
  reason       TEXT,
  refunded_by  TEXT REFERENCES users_local(id),
  hlc          TEXT NOT NULL,
  sync_status  TEXT NOT NULL DEFAULT 'pending',
  created_at   INTEGER NOT NULL
);

-- ─── Kitchen ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS kitchen_tickets_local (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders_local(id),
  station_name TEXT,
  status       TEXT NOT NULL DEFAULT 'pending',
  started_at   INTEGER,
  completed_at INTEGER,
  hlc_timestamp TEXT NOT NULL,
  sync_status  TEXT NOT NULL DEFAULT 'pending',
  created_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kitchen_ticket_items_local (
  id          TEXT PRIMARY KEY,
  ticket_id   TEXT NOT NULL REFERENCES kitchen_tickets_local(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL,
  name        TEXT NOT NULL,
  quantity    INTEGER NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'pending',
  notes       TEXT
);

-- ─── Inventory (local view) ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_items_local (
  id            TEXT PRIMARY KEY,
  outlet_id     TEXT NOT NULL,
  name          TEXT NOT NULL,
  unit          TEXT NOT NULL,
  current_stock REAL NOT NULL DEFAULT 0,
  low_stock_threshold REAL,
  hlc_timestamp TEXT,
  synced_at     INTEGER
);

-- ─── Customers (90-day rolling cache) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers_local (
  id         TEXT PRIMARY KEY,
  name       TEXT,
  phone      TEXT,
  email      TEXT,
  points     REAL NOT NULL DEFAULT 0,
  hlc_timestamp TEXT,
  synced_at  INTEGER
);
CREATE INDEX IF NOT EXISTS idx_customers_local_phone ON customers_local (phone);

-- ─── Shift sessions ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_shift_sessions_local (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users_local(id),
  outlet_id    TEXT NOT NULL,
  register_id  TEXT,
  started_at   INTEGER NOT NULL,
  ended_at     INTEGER,
  override_until INTEGER,
  hlc_timestamp TEXT NOT NULL,
  sync_status  TEXT NOT NULL DEFAULT 'pending'
);

-- ─── Audit logs (24h rolling cache) ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs_local (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users_local(id),
  action      TEXT NOT NULL,
  resource    TEXT,
  resource_id TEXT,
  detail_json TEXT,
  hlc         TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_local_created ON audit_logs_local (created_at DESC);
