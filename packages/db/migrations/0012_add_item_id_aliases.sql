-- =============================================================================
-- Migration: 0012_add_item_id_aliases.sql
-- Add compatibility `item_id` columns aliased to `menu_item_id` for legacy APIs
-- =============================================================================

BEGIN;

-- Add `item_id` to item_variants
ALTER TABLE item_variants ADD COLUMN IF NOT EXISTS item_id UUID;
UPDATE item_variants SET item_id = menu_item_id WHERE item_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_item_variants_item_id ON item_variants(item_id);

-- Add `item_id` to product_platform_prices
ALTER TABLE product_platform_prices ADD COLUMN IF NOT EXISTS item_id UUID;
UPDATE product_platform_prices SET item_id = menu_item_id WHERE item_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_product_platform_prices_item_id ON product_platform_prices(item_id);

-- Add `item_id` to item_availability_toggles
ALTER TABLE item_availability_toggles ADD COLUMN IF NOT EXISTS item_id UUID;
UPDATE item_availability_toggles SET item_id = menu_item_id WHERE item_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_item_avail_item_id ON item_availability_toggles(item_id, outlet_id);

-- Trigger function to keep item_id in sync with menu_item_id on INSERT/UPDATE
CREATE OR REPLACE FUNCTION _sync_menu_item_id_to_item_id() RETURNS trigger AS $$
BEGIN
  NEW.item_id := NEW.menu_item_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_item_variants_sync_item_id BEFORE INSERT OR UPDATE ON item_variants FOR EACH ROW EXECUTE FUNCTION _sync_menu_item_id_to_item_id();
CREATE TRIGGER trg_product_platform_prices_sync_item_id BEFORE INSERT OR UPDATE ON product_platform_prices FOR EACH ROW EXECUTE FUNCTION _sync_menu_item_id_to_item_id();
CREATE TRIGGER trg_item_availability_sync_item_id BEFORE INSERT OR UPDATE ON item_availability_toggles FOR EACH ROW EXECUTE FUNCTION _sync_menu_item_id_to_item_id();

COMMIT;
