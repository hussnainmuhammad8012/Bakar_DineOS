-- =============================================================================
-- Migration: 021_apply_rls_policies.sql
-- Audit ref: docs/REBUILD_PLAN.md B-001
-- Plan ref:  IMPLEMENTATION_PLAN__1_.md §3.1
--
-- Applies row-level security to every tenant-scoped table.
--
-- Pattern per table:
--   ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
--   ALTER TABLE <t> FORCE  ROW LEVEL SECURITY;     -- applies even to owner
--   CREATE POLICY tenant_isolation_select ON <t> FOR SELECT TO pos_app
--     USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
--   ... insert / update / delete with WITH CHECK
--   CREATE POLICY superadmin_full_access ON <t> FOR ALL TO pos_superadmin
--     USING (true) WITH CHECK (true);
--   -- where outlet_id exists, an extra outlet_scope policy.
--
-- Tables list is EXPLICIT (not dynamic) so reviewers see exactly what's
-- covered. The CI test packages/db/tests/rls.test.ts verifies completeness.
-- =============================================================================

-- Helper: emits the 5 standard policies + optional outlet_scope policy.
-- Idempotent.
CREATE OR REPLACE FUNCTION _pos_apply_tenant_rls(
  p_table          TEXT,
  p_has_outlet_id  BOOLEAN DEFAULT TRUE
) RETURNS VOID AS $$
DECLARE
  policy_name TEXT;
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', p_table);
  EXECUTE format('ALTER TABLE %I FORCE  ROW LEVEL SECURITY', p_table);

  FOR policy_name IN
    SELECT unnest(ARRAY[
      'tenant_isolation_select',
      'tenant_isolation_insert',
      'tenant_isolation_update',
      'tenant_isolation_delete',
      'superadmin_full_access'
    ])
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = p_table AND policyname = policy_name
    ) THEN CONTINUE; END IF;

    CASE policy_name
      WHEN 'tenant_isolation_select' THEN
        EXECUTE format($f$
          CREATE POLICY tenant_isolation_select ON %I
            FOR SELECT TO pos_app
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
        $f$, p_table);
      WHEN 'tenant_isolation_insert' THEN
        EXECUTE format($f$
          CREATE POLICY tenant_isolation_insert ON %I
            FOR INSERT TO pos_app
            WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid)
        $f$, p_table);
      WHEN 'tenant_isolation_update' THEN
        EXECUTE format($f$
          CREATE POLICY tenant_isolation_update ON %I
            FOR UPDATE TO pos_app
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
            WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid)
        $f$, p_table);
      WHEN 'tenant_isolation_delete' THEN
        EXECUTE format($f$
          CREATE POLICY tenant_isolation_delete ON %I
            FOR DELETE TO pos_app
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
        $f$, p_table);
      WHEN 'superadmin_full_access' THEN
        EXECUTE format($f$
          CREATE POLICY superadmin_full_access ON %I
            FOR ALL TO pos_superadmin
            USING (true) WITH CHECK (true)
        $f$, p_table);
    END CASE;
  END LOOP;

  IF p_has_outlet_id THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = p_table AND policyname = 'outlet_scope'
    ) THEN
      EXECUTE format($f$
        CREATE POLICY outlet_scope ON %I
          FOR ALL TO pos_app
          USING (
            tenant_id = current_setting('app.current_tenant_id')::uuid
            AND (
              current_setting('app.current_outlet_scope', true) = 'all'
              OR outlet_id::text = ANY(
                string_to_array(current_setting('app.current_outlet_scope', true), ',')
              )
            )
          )
      $f$, p_table);
    END IF;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Helper: applies immutable audit-log RLS (no UPDATE/DELETE policies + REVOKE).
CREATE OR REPLACE FUNCTION _pos_apply_audit_rls(p_table TEXT) RETURNS VOID AS $$
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', p_table);
  EXECUTE format('ALTER TABLE %I FORCE  ROW LEVEL SECURITY', p_table);

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = p_table AND policyname = 'audit_select'
  ) THEN
    EXECUTE format($f$
      CREATE POLICY audit_select ON %I FOR SELECT TO pos_app
        USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
    $f$, p_table);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = p_table AND policyname = 'audit_insert'
  ) THEN
    EXECUTE format($f$
      CREATE POLICY audit_insert ON %I FOR INSERT TO pos_app
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid)
    $f$, p_table);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = p_table AND policyname = 'superadmin_read'
  ) THEN
    EXECUTE format($f$
      CREATE POLICY superadmin_read ON %I FOR SELECT TO pos_superadmin
        USING (true)
    $f$, p_table);
  END IF;

  -- Hard revoke. Fails loudly (intentionally) if a role doesn't exist.
  EXECUTE format('REVOKE UPDATE, DELETE ON %I FROM pos_app, pos_superadmin', p_table);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Apply to every tenant-scoped table.
-- Tables marked WITH outlet_id get the outlet_scope policy too.
-- =============================================================================

-- Tenant + Brand + Outlet config
SELECT _pos_apply_tenant_rls('client_settings',          FALSE);
SELECT _pos_apply_tenant_rls('brands',                   FALSE);
SELECT _pos_apply_tenant_rls('brand_settings',           FALSE);
SELECT _pos_apply_tenant_rls('outlets',                  FALSE);
SELECT _pos_apply_tenant_rls('outlet_operating_hours',   TRUE);
SELECT _pos_apply_tenant_rls('outlet_tax_profiles',      TRUE);
SELECT _pos_apply_tenant_rls('outlet_tax_authorities',   TRUE);
SELECT _pos_apply_tenant_rls('license_keys',             FALSE);
SELECT _pos_apply_tenant_rls('devices',                  TRUE);
SELECT _pos_apply_tenant_rls('registers',                TRUE);

-- Business day
SELECT _pos_apply_tenant_rls('business_days',            TRUE);
SELECT _pos_apply_tenant_rls('daily_settlements',        TRUE);
SELECT _pos_apply_tenant_rls('daily_cash_books',         TRUE);
SELECT _pos_apply_tenant_rls('cash_book_entries',        TRUE);

-- Ownership
SELECT _pos_apply_tenant_rls('owners',                   FALSE);
SELECT _pos_apply_tenant_rls('business_partnerships',    FALSE);
SELECT _pos_apply_tenant_rls('partners',                 FALSE);
SELECT _pos_apply_tenant_rls('partner_profit_reports',   FALSE);
SELECT _pos_apply_tenant_rls('brand_hq',                 FALSE);
SELECT _pos_apply_tenant_rls('franchise_owners',         FALSE);
SELECT _pos_apply_tenant_rls('franchise_agreements',     TRUE);
SELECT _pos_apply_tenant_rls('franchise_royalty_invoices', TRUE);
SELECT _pos_apply_tenant_rls('hq_visibility_rules',      FALSE);

-- RBAC + Users
SELECT _pos_apply_tenant_rls('users',                    FALSE);
SELECT _pos_apply_tenant_rls('user_role_assignments',    FALSE);
SELECT _pos_apply_tenant_rls('role_permission_sets',     FALSE);
SELECT _pos_apply_tenant_rls('user_permission_overrides', FALSE);
SELECT _pos_apply_tenant_rls('user_login_restrictions',  FALSE);
SELECT _pos_apply_tenant_rls('user_shift_sessions',      TRUE);
SELECT _pos_apply_tenant_rls('blocked_users_log',        FALSE);
SELECT _pos_apply_tenant_rls('pin_override_logs',        TRUE);

-- Floor / Tables / Kitchen
SELECT _pos_apply_tenant_rls('table_sections',           TRUE);
SELECT _pos_apply_tenant_rls('floor_tables',             TRUE);
SELECT _pos_apply_tenant_rls('kitchen_stations',         TRUE);
SELECT _pos_apply_tenant_rls('kitchen_routing_rules',    TRUE);
SELECT _pos_apply_tenant_rls('kitchen_tickets',          TRUE);
SELECT _pos_apply_tenant_rls('thermal_printers',         TRUE);

-- Menu
SELECT _pos_apply_tenant_rls('menu_versions',            FALSE);
SELECT _pos_apply_tenant_rls('menu_departments',         FALSE);
SELECT _pos_apply_tenant_rls('menu_categories',          FALSE);
SELECT _pos_apply_tenant_rls('menu_items',               FALSE);
SELECT _pos_apply_tenant_rls('item_variants',            FALSE);
SELECT _pos_apply_tenant_rls('modifier_groups',          FALSE);
SELECT _pos_apply_tenant_rls('modifiers',                FALSE);
SELECT _pos_apply_tenant_rls('menu_item_modifier_groups', FALSE);
SELECT _pos_apply_tenant_rls('combo_meals',              FALSE);
SELECT _pos_apply_tenant_rls('combo_items',              FALSE);
SELECT _pos_apply_tenant_rls('product_platform_prices',  FALSE);
SELECT _pos_apply_tenant_rls('outlet_menu_overrides',    TRUE);
SELECT _pos_apply_tenant_rls('item_availability_toggles', TRUE);
SELECT _pos_apply_tenant_rls('pricing_schedules',        FALSE);
SELECT _pos_apply_tenant_rls('discount_rules',           FALSE);

-- Orders & payments
SELECT _pos_apply_tenant_rls('orders',                   TRUE);
SELECT _pos_apply_tenant_rls('order_items',              TRUE);
SELECT _pos_apply_tenant_rls('order_item_modifiers',     FALSE);
SELECT _pos_apply_tenant_rls('order_status_history',     FALSE);
SELECT _pos_apply_tenant_rls('hold_orders',              TRUE);
SELECT _pos_apply_tenant_rls('order_discounts',          FALSE);
SELECT _pos_apply_tenant_rls('voids',                    FALSE);
SELECT _pos_apply_tenant_rls('refunds',                  FALSE);
SELECT _pos_apply_tenant_rls('sale_returns',             FALSE);
SELECT _pos_apply_tenant_rls('payments',                 TRUE);
SELECT _pos_apply_tenant_rls('cash_drawer_sessions',     TRUE);
SELECT _pos_apply_tenant_rls('cash_drawer_events',       TRUE);
SELECT _pos_apply_tenant_rls('expenses',                 TRUE);
SELECT _pos_apply_tenant_rls('expense_categories',       FALSE);
SELECT _pos_apply_tenant_rls('bank_deposits',            TRUE);
SELECT _pos_apply_tenant_rls('credit_notes',             TRUE);
SELECT _pos_apply_tenant_rls('petty_cash',               TRUE);
SELECT _pos_apply_tenant_rls('petty_cash_transactions',  TRUE);
SELECT _pos_apply_tenant_rls('due_orders',               TRUE);
SELECT _pos_apply_tenant_rls('corporate_accounts',       FALSE);

-- Compliance
SELECT _pos_apply_tenant_rls('fiscal_invoices',          TRUE);
SELECT _pos_apply_tenant_rls('fiscal_invoice_queues',    FALSE);

-- Inventory
SELECT _pos_apply_tenant_rls('inventory_items',          TRUE);
SELECT _pos_apply_tenant_rls('ingredient_batches',       TRUE);
SELECT _pos_apply_tenant_rls('recipes',                  FALSE);
SELECT _pos_apply_tenant_rls('recipe_ingredients',       FALSE);
SELECT _pos_apply_tenant_rls('inventory_movements',      TRUE);
SELECT _pos_apply_tenant_rls('suppliers',                FALSE);
SELECT _pos_apply_tenant_rls('supplier_stalls',          FALSE);
SELECT _pos_apply_tenant_rls('purchase_orders',          TRUE);
SELECT _pos_apply_tenant_rls('purchase_order_items',     FALSE);
SELECT _pos_apply_tenant_rls('vendor_payments',          TRUE);
SELECT _pos_apply_tenant_rls('vendor_payment_allocations', FALSE);
SELECT _pos_apply_tenant_rls('vendor_ledger_entries',    FALSE);
SELECT _pos_apply_tenant_rls('stock_issues',             TRUE);
SELECT _pos_apply_tenant_rls('stock_issue_items',        FALSE);
SELECT _pos_apply_tenant_rls('stock_returns',            TRUE);
SELECT _pos_apply_tenant_rls('stock_return_items',       FALSE);
SELECT _pos_apply_tenant_rls('stock_adjustments',        TRUE);
SELECT _pos_apply_tenant_rls('waste_logs',               TRUE);
SELECT _pos_apply_tenant_rls('raw_material_sales',       TRUE);

-- Delivery
SELECT _pos_apply_tenant_rls('delivery_zones',           TRUE);
SELECT _pos_apply_tenant_rls('riders',                   TRUE);
SELECT _pos_apply_tenant_rls('dispatchers',              TRUE);
SELECT _pos_apply_tenant_rls('delivery_orders',          TRUE);
SELECT _pos_apply_tenant_rls('third_party_platform_configs', TRUE);
SELECT _pos_apply_tenant_rls('third_party_item_mappings', TRUE);
SELECT _pos_apply_tenant_rls('third_party_webhook_logs', TRUE);
SELECT _pos_apply_tenant_rls('rider_cod_reconciliations', TRUE);

-- Loyalty / Customers / Reviews
SELECT _pos_apply_tenant_rls('customers',                FALSE);
SELECT _pos_apply_tenant_rls('loyalty_programs',         FALSE);
SELECT _pos_apply_tenant_rls('loyalty_tiers',            FALSE);
SELECT _pos_apply_tenant_rls('loyalty_transactions',     FALSE);
SELECT _pos_apply_tenant_rls('loyalty_rewards',          FALSE);
SELECT _pos_apply_tenant_rls('marketing_campaigns',      FALSE);
SELECT _pos_apply_tenant_rls('review_forms',             FALSE);
SELECT _pos_apply_tenant_rls('review_responses',         FALSE);

-- Sync infra
SELECT _pos_apply_tenant_rls('sync_sessions',            FALSE);
SELECT _pos_apply_tenant_rls('conflict_logs',            FALSE);
SELECT _pos_apply_tenant_rls('sync_idempotency_keys',    FALSE);

-- Notifications
SELECT _pos_apply_tenant_rls('notifications',            FALSE);
SELECT _pos_apply_tenant_rls('notification_preferences', FALSE);

-- Theme
SELECT _pos_apply_tenant_rls('theme_configs',            FALSE);

-- Reports
SELECT _pos_apply_tenant_rls('saved_reports',            FALSE);
SELECT _pos_apply_tenant_rls('scheduled_reports',        FALSE);
SELECT _pos_apply_tenant_rls('report_delivery_logs',     FALSE);

-- =============================================================================
-- Audit logs: immutable RLS (no UPDATE/DELETE policies, REVOKE on top).
-- =============================================================================
SELECT _pos_apply_audit_rls('audit_logs');

-- platform_audit_logs lives in the superadmin domain.
ALTER TABLE platform_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_audit_logs FORCE  ROW LEVEL SECURITY;

DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='platform_audit_logs' AND policyname='superadmin_read_all') THEN
    EXECUTE 'CREATE POLICY superadmin_read_all ON platform_audit_logs FOR SELECT TO pos_superadmin USING (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='platform_audit_logs' AND policyname='superadmin_insert') THEN
    EXECUTE 'CREATE POLICY superadmin_insert ON platform_audit_logs FOR INSERT TO pos_superadmin WITH CHECK (true)';
  END IF;
  EXECUTE 'REVOKE ALL ON platform_audit_logs FROM pos_app';
  EXECUTE 'REVOKE UPDATE, DELETE ON platform_audit_logs FROM pos_superadmin';
END
$do$;

-- Drop the helper functions -- they were only needed during migration.
DROP FUNCTION _pos_apply_tenant_rls(TEXT, BOOLEAN);
DROP FUNCTION _pos_apply_audit_rls(TEXT);
