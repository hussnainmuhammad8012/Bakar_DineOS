-- Migration 024: Menu Versions Extensions for Brand-Level Menu Manager
-- Adds status, brand_id, and snapshot_hash fields to menu_versions table
-- Part of D-003 Brand-Level Menu Manager feature

-- Add status field for draft/published lifecycle
DO $$ BEGIN
  CREATE TYPE menu_version_status AS ENUM ('draft', 'published');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE menu_versions
  ADD COLUMN IF NOT EXISTS status menu_version_status NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS brand_id uuid,
  ADD COLUMN IF NOT EXISTS snapshot_hash text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Add unique constraint: only one draft per brand
CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_versions_brand_draft 
  ON menu_versions(tenant_id, brand_id, status) 
  WHERE status = 'draft';

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_menu_versions_tenant_brand_active 
  ON menu_versions(tenant_id, brand_id, is_active);

CREATE INDEX IF NOT EXISTS idx_menu_versions_brand_status 
  ON menu_versions(brand_id, status);

-- Add foreign key constraint to brands table
ALTER TABLE menu_versions
  ADD CONSTRAINT fk_menu_versions_brand
  FOREIGN KEY (brand_id) REFERENCES brands(id)
  ON DELETE RESTRICT;

-- Add comment
COMMENT ON COLUMN menu_versions.status IS 'Draft or published status. Only one draft per brand allowed.';
COMMENT ON COLUMN menu_versions.brand_id IS 'Brand that owns this menu version. NULL for legacy outlet-specific menus.';
COMMENT ON COLUMN menu_versions.snapshot_hash IS 'SHA-256 hash of snapshot_json for integrity verification.';
