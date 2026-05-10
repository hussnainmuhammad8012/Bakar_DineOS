-- =====================================================================
-- Task 20: Performance optimizations for Brand-Level Menu Manager
-- D-003 Brand-Level Menu Manager feature
-- =====================================================================
-- This migration adds targeted indexes for the menu versioning system
-- to ensure all operations meet <2s performance requirements for 500+ items.
-- =====================================================================

-- ── menu_versions indexes ─────────────────────────────────────────────────────

-- Primary lookup: active brand version (used in every menu pull + sync)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_menu_versions_brand_active
  ON menu_versions (tenant_id, brand_id, is_active)
  WHERE is_active = true;

-- Status filter (draft vs published listing)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_menu_versions_brand_status
  ON menu_versions (tenant_id, brand_id, status, version_number DESC);

-- Published by user + date (audit queries)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_menu_versions_published
  ON menu_versions (tenant_id, published_by, published_at DESC)
  WHERE status = 'published';

-- ── outlet_menu_overrides indexes ─────────────────────────────────────────────

-- Primary override lookup: outlet + item (covers all CRUD operations)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_outlet_menu_overrides_outlet_item
  ON outlet_menu_overrides (outlet_id, menu_item_id);

-- Variant-level override lookup
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_outlet_menu_overrides_variant
  ON outlet_menu_overrides (outlet_id, menu_item_id, variant_id)
  WHERE variant_id IS NOT NULL;

-- Hidden items fast filter
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_outlet_menu_overrides_hidden
  ON outlet_menu_overrides (outlet_id, is_available)
  WHERE is_available = false;

-- ── product_platform_prices indexes ──────────────────────────────────────────

-- Platform pricing lookup per item (used in sync merge + override display)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_platform_prices_item
  ON product_platform_prices (menu_item_id, platform);

-- Variant-level platform pricing
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_platform_prices_variant
  ON product_platform_prices (menu_item_id, variant_id, platform)
  WHERE variant_id IS NOT NULL;

-- ── audit_logs indexes (menu module filtering) ───────────────────────────────

-- Fast module+action filter for the audit endpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_menu
  ON audit_logs (tenant_id, module, action, created_at DESC)
  WHERE module = 'menu';

-- Actor filter for audit queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_menu_actor
  ON audit_logs (tenant_id, actor_id, created_at DESC)
  WHERE module = 'menu';

-- ── outlets: current menu version FK ─────────────────────────────────────────

-- Speed up "which outlets are on version X" queries (used in version history)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_outlets_current_menu_version
  ON outlets (current_menu_version_id)
  WHERE current_menu_version_id IS NOT NULL;

-- ── notifications: outlet menu type filter ───────────────────────────────────

-- Speed up unread menu notifications lookup (badge display)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_outlet_menu
  ON notifications (outlet_id, type, is_read, created_at DESC)
  WHERE type = 'menu_version_available';
