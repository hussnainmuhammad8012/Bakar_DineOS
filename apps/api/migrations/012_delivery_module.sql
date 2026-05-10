-- =============================================================================
-- Migration: 012_delivery_module.sql
-- Part 12 — Delivery Integration
--
-- FEATURE FLAG GATED: delivery (master) + foodpanda, careem, cheetay, own_fleet
-- Schema is always created; application layer skips logic when flag is OFF.
-- =============================================================================

-- ─── Enums ────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'delivery_status') THEN
    CREATE TYPE delivery_status AS ENUM (
      'pending','assigned','accepted_by_rider','picked_up',
      'en_route','delivered','failed','cancelled'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'third_party_platform') THEN
    CREATE TYPE third_party_platform AS ENUM (
      'own_fleet','foodpanda','careem','cheetay','other'
    );
  END IF;
END $$;

-- ─── Delivery zones ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS delivery_zones (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL,
  outlet_id         UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  polygon_geojson   JSONB NOT NULL,
  base_fee_pkr      NUMERIC(14,2) NOT NULL DEFAULT 0,
  per_km_fee_pkr    NUMERIC(14,2) NOT NULL DEFAULT 0,
  estimated_minutes INT,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_delivery_zones_outlet ON delivery_zones(tenant_id, outlet_id, is_active);

-- ─── Riders ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS riders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  outlet_id     UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  user_id       UUID REFERENCES users(id),              -- optional: if rider has a system account
  display_name  TEXT NOT NULL,
  cnic          TEXT,
  phone         TEXT NOT NULL,
  vehicle_plate TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  is_blocked    BOOLEAN NOT NULL DEFAULT false,
  block_reason  TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_riders_outlet ON riders(tenant_id, outlet_id, is_active);

-- ─── Dispatchers ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dispatchers (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (outlet_id, user_id)
);

-- ─── Delivery orders ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS delivery_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL,
  outlet_id           UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  order_id            TEXT NOT NULL,                    -- orders.id (ULID)
  platform            third_party_platform NOT NULL DEFAULT 'own_fleet',
  external_order_id   TEXT,                             -- foodpanda/careem order ID
  external_ref_no     TEXT,                             -- human-readable ref from platform
  rider_id            UUID REFERENCES riders(id),
  dispatcher_id       UUID REFERENCES dispatchers(id),
  zone_id             UUID REFERENCES delivery_zones(id),
  status              delivery_status NOT NULL DEFAULT 'pending',

  -- Customer info (may differ from order.customer for 3rd-party)
  customer_name       TEXT,
  customer_phone      TEXT,
  delivery_address    TEXT,
  geo_lat             NUMERIC(9,6),
  geo_lng             NUMERIC(9,6),

  -- Financials
  fee_pkr             NUMERIC(14,2) NOT NULL DEFAULT 0,
  cod_pkr             NUMERIC(14,2) NOT NULL DEFAULT 0, -- cash to collect on delivery
  commission_pct      NUMERIC(5,2),                     -- 3rd-party platform commission %
  commission_pkr      NUMERIC(14,2),                    -- computed = order.total * commission_pct / 100

  -- Timestamps
  assigned_at         TIMESTAMPTZ,
  picked_up_at        TIMESTAMPTZ,
  delivered_at        TIMESTAMPTZ,
  cancelled_at        TIMESTAMPTZ,
  cancel_reason       TEXT,

  -- Proof of delivery
  proof_signature_url TEXT,
  proof_photo_url     TEXT,

  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Idempotency: one 3rd-party order per platform per outlet
  UNIQUE (platform, external_order_id) WHERE external_order_id IS NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_status  ON delivery_orders(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_rider   ON delivery_orders(rider_id, status);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_order   ON delivery_orders(order_id);

-- ─── Third-party platform configs ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS third_party_platform_configs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL,
  outlet_id             UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  platform              third_party_platform NOT NULL,
  external_outlet_id    TEXT NOT NULL,               -- foodpanda restaurant_id etc.
  is_enabled            BOOLEAN NOT NULL DEFAULT false,
  auto_accept           BOOLEAN NOT NULL DEFAULT false,
  default_prep_minutes  INT NOT NULL DEFAULT 20,
  commission_pct        NUMERIC(5,2),
  encrypted_api_key     TEXT,                        -- AES-256-GCM encrypted
  encrypted_api_secret  TEXT,
  encrypted_webhook_secret TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, platform)
);

-- ─── Third-party item mappings ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS third_party_item_mappings (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL,
  outlet_id          UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  platform           third_party_platform NOT NULL,
  external_item_id   TEXT NOT NULL,
  external_variant_id TEXT,
  menu_item_id       UUID NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  variant_id         UUID REFERENCES item_variants(id),
  UNIQUE (outlet_id, platform, external_item_id, external_variant_id)
);

-- ─── Webhook logs (append-only, BIGSERIAL for high-volume inserts) ─────────────
CREATE TABLE IF NOT EXISTS third_party_webhook_logs (
  id                    BIGSERIAL PRIMARY KEY,
  tenant_id             UUID,                          -- NULL if lookup failed
  outlet_id             UUID,
  platform              third_party_platform NOT NULL,
  event                 TEXT NOT NULL,
  signature_valid       BOOLEAN NOT NULL,
  external_order_id     TEXT,
  http_status_returned  SMALLINT,
  payload               JSONB NOT NULL,
  received_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at          TIMESTAMPTZ,
  error                 TEXT
);
CREATE INDEX IF NOT EXISTS idx_3p_webhooks_recent
  ON third_party_webhook_logs(platform, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_3p_webhooks_ext_order
  ON third_party_webhook_logs(platform, external_order_id)
  WHERE external_order_id IS NOT NULL;

-- ─── Rider COD reconciliations ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rider_cod_reconciliations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL,
  outlet_id         UUID NOT NULL REFERENCES outlets(id),
  business_day_id   UUID NOT NULL,                   -- references business_days.id
  rider_id          UUID NOT NULL REFERENCES riders(id),
  expected_cash_pkr NUMERIC(14,2) NOT NULL,
  counted_cash_pkr  NUMERIC(14,2) NOT NULL,
  variance_pkr      NUMERIC(14,2) NOT NULL GENERATED ALWAYS AS (counted_cash_pkr - expected_cash_pkr) STORED,
  variance_reason   TEXT,
  reconciled_by     UUID REFERENCES users(id),
  reconciled_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  status            TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','reconciled','escalated'))
);
CREATE INDEX IF NOT EXISTS idx_cod_recon_rider_day
  ON rider_cod_reconciliations(rider_id, business_day_id);

-- ─── Rider sessions (PWA magic-link) ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rider_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  rider_id      UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  token_hash    TEXT NOT NULL UNIQUE,               -- bcrypt hash of the magic-link token
  expires_at    TIMESTAMPTZ NOT NULL,               -- now() + 12h
  used_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Outbound callback queue ──────────────────────────────────────────────────
-- Tracks pending/retry status of status-callback calls to 3rd-party platforms.
CREATE TABLE IF NOT EXISTS platform_callback_log (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID NOT NULL,
  delivery_id  UUID NOT NULL REFERENCES delivery_orders(id) ON DELETE CASCADE,
  platform     third_party_platform NOT NULL,
  event        TEXT NOT NULL,                        -- 'accept','ready','picked_up','cancel'
  status       TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','sent','failed','abandoned')),
  attempts     INT NOT NULL DEFAULT 0,
  last_error   TEXT,
  sent_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
