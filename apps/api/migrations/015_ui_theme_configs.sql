-- apps/api/migrations/015_ui_theme_configs.sql
-- Part 15.4 — Theme Configuration System

CREATE TABLE theme_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('tenant_default','outlet_override','user_preference')),
  outlet_id UUID,
  user_id UUID,
  mode TEXT NOT NULL CHECK (mode IN ('light','dark','system')),
  primary_color_hex TEXT NOT NULL DEFAULT '#0F766E',
  accent_color_hex TEXT NOT NULL DEFAULT '#16A34A',
  brand_logo_url TEXT,
  receipt_header_logo_url TEXT,
  custom_overrides JSONB NOT NULL DEFAULT '{}',  -- super-admin-allowed token overrides
  set_by_superadmin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_theme_tenant_scope ON theme_configs(tenant_id, scope);
