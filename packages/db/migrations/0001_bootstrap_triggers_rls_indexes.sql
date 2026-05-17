-- ═══════════════════════════════════════════════════════════════════════════
-- MIGRATION 0001 — Bootstrap: triggers, roles, indexes, RLS, partitioning
-- Plan reference: Part 2.0 (conventions), Part 3.1 (RLS)
--
-- This migration is hand-edited per plan spec. It must run AFTER Drizzle's
-- auto-generated DDL migration that creates the tables.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. EXTENSIONS
-- ═══════════════════════════════════════════════════════════════════════════
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;     -- trigram indexes for fuzzy search

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. TRIGGER FUNCTION: set_updated_at()   (plan Part 2.0.3)
-- ═══════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to every table that has updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT table_name FROM information_schema.columns
    WHERE column_name = 'updated_at'
      AND table_schema = 'public'
    GROUP BY table_name
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON %I', tbl
    );
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      tbl
    );
  END LOOP;
END $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. POSTGRESQL ROLES   (plan Part 3.1)
-- ═══════════════════════════════════════════════════════════════════════════
-- These are idempotent; in production the passwords come from Doppler.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_app') THEN
    CREATE ROLE pos_app LOGIN PASSWORD 'change_me_pos_app';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_superadmin') THEN
    CREATE ROLE pos_superadmin LOGIN PASSWORD 'change_me_pos_superadmin';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_migrate') THEN
    CREATE ROLE pos_migrate LOGIN PASSWORD 'change_me_pos_migrate';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pos_readonly') THEN
    CREATE ROLE pos_readonly LOGIN PASSWORD 'change_me_pos_readonly';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO pos_app, pos_superadmin, pos_readonly;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_superadmin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pos_readonly;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pos_app, pos_superadmin;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pos_app, pos_superadmin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO pos_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO pos_app, pos_superadmin;

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. INDEXES   (plan Part 2.1 – 2.4 + all domains)
-- ═══════════════════════════════════════════════════════════════════════════

-- Super Admin
CREATE INDEX IF NOT EXISTS idx_superadmin_users_active ON superadmin_users(is_active) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_platform_invoices_client_status ON platform_invoices(client_id, status);
CREATE INDEX IF NOT EXISTS idx_platform_invoices_due_date ON platform_invoices(due_date) WHERE status IN ('sent','overdue');
CREATE INDEX IF NOT EXISTS idx_platform_audit_client_time ON platform_audit_logs(client_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_audit_module_time ON platform_audit_logs(client_id, module, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_audit_actor ON platform_audit_logs(actor_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_client_status ON support_tickets(client_id, status);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned ON support_tickets(assigned_to_superadmin_id, status);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON support_ticket_messages(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_branch_status_client ON branch_online_status(client_id, is_online);

-- Clients / Tenants
CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_subscription ON clients(subscription_status, current_period_end);
CREATE INDEX IF NOT EXISTS idx_brands_tenant ON brands(tenant_id) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_outlets_tenant_status ON outlets(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_outlets_brand ON outlets(brand_id);
CREATE INDEX IF NOT EXISTS idx_op_hours_outlet ON outlet_operating_hours(outlet_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_tax_profiles_outlet ON outlet_tax_profiles(outlet_id);
CREATE INDEX IF NOT EXISTS idx_license_outlet_status ON license_keys(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_devices_outlet_active ON devices(outlet_id, is_active);
CREATE INDEX IF NOT EXISTS idx_heartbeats_device_time ON device_heartbeats(device_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_registers_outlet ON registers(outlet_id, is_active);

-- Business Day
CREATE INDEX IF NOT EXISTS idx_biz_days_outlet_date ON business_days(outlet_id, business_date DESC);
CREATE INDEX IF NOT EXISTS idx_biz_days_status ON business_days(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_entries_day ON cash_book_entries(business_day_id, occurred_at);

-- Ownership
CREATE INDEX IF NOT EXISTS idx_owners_tenant ON owners(tenant_id);
CREATE INDEX IF NOT EXISTS idx_partners_partnership ON partners(partnership_id, is_active);
CREATE INDEX IF NOT EXISTS idx_royalty_inv_agreement ON franchise_royalty_invoices(franchise_agreement_id, period_start);

-- Users
CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_login_restrict_user ON user_login_restrictions(user_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_shift_sessions_user ON user_shift_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_role_assigns_user ON user_role_assignments(user_id, role_key);
CREATE INDEX IF NOT EXISTS idx_blocked_users_log ON blocked_users_log(tenant_id, user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_staff_attendance ON staff_attendance(tenant_id, user_id, check_in_at DESC);

-- Floor / Tables
CREATE INDEX IF NOT EXISTS idx_sections_outlet ON table_sections(outlet_id);
CREATE INDEX IF NOT EXISTS idx_floor_tables_outlet ON floor_tables(outlet_id, section_id);
CREATE INDEX IF NOT EXISTS idx_reservations_table ON table_reservations(table_id, reserved_for);

-- Menu
CREATE INDEX IF NOT EXISTS idx_menu_cats_tenant ON menu_categories(tenant_id, department_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_menu_items_tenant ON menu_items(tenant_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_item_variants ON item_variants(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_item_avail_outlet ON item_availability_toggles(outlet_id, menu_item_id);

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_outlet_bday ON orders(outlet_id, business_day_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant_created ON orders(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_bill ON orders(outlet_id, bill_number);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history ON order_status_history(order_id, occurred_at);

-- Audit logs (tenant-scoped)
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_time ON audit_logs(tenant_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(tenant_id, module, occurred_at DESC);

-- Kitchen
CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_order ON kitchen_tickets(order_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_station ON kitchen_tickets(station_id, status);
CREATE INDEX IF NOT EXISTS idx_kitchen_ticket_items ON kitchen_ticket_items(ticket_id);

-- Payments
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_outlet_bday ON payments(outlet_id, business_day_id);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_outlet ON cash_drawer_sessions(outlet_id, business_day_id);
CREATE INDEX IF NOT EXISTS idx_cash_events_session ON cash_drawer_events(session_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_order ON fiscal_invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_status ON fiscal_invoices(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_due_orders_outlet ON due_orders(outlet_id, status);

-- Delivery
CREATE INDEX IF NOT EXISTS idx_delivery_orders_order ON delivery_orders(order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_rider ON delivery_orders(rider_id, status);

-- Inventory
CREATE INDEX IF NOT EXISTS idx_inv_items_tenant ON inventory_items(tenant_id, outlet_id);
CREATE INDEX IF NOT EXISTS idx_inv_batches_item ON inventory_batches(inventory_item_id, outlet_id);
CREATE INDEX IF NOT EXISTS idx_inv_movements_item ON inventory_movements(inventory_item_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_recipes_menu_item ON recipes(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredients ON recipe_ingredients(recipe_id);
CREATE INDEX IF NOT EXISTS idx_po_supplier ON purchase_orders(supplier_id, status);

-- Customers / Loyalty
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(tenant_id, phone);
CREATE INDEX IF NOT EXISTS idx_loyalty_txns_customer ON loyalty_transactions(customer_id, created_at DESC);

-- Sync
CREATE INDEX IF NOT EXISTS idx_sync_sessions_device ON sync_sessions(device_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_conflict_logs_table_time ON conflict_logs(tenant_id, table_name, occurred_at DESC);

-- Notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(recipient_user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_tenant ON notifications(tenant_id, created_at DESC);

-- Full-text search indexes (plan Part 1.3 — tsvector + pg_trgm)
CREATE INDEX IF NOT EXISTS idx_customers_phone_trgm ON customers USING gin (phone gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menu_items_name_trgm ON menu_items USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_orders_plt_trgm ON orders USING gin (plt_number gin_trgm_ops);

-- ═══════════════════════════════════════════════════════════════════════════
-- 5. RLS POLICIES   (plan Part 3.1)
--    Generated programmatically for all tenant-scoped tables.
-- ═══════════════════════════════════════════════════════════════════════════

-- Helper function to apply standard tenant RLS to a table
CREATE OR REPLACE FUNCTION _apply_tenant_rls(tbl TEXT, has_outlet BOOLEAN DEFAULT true)
RETURNS VOID AS $$
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);

  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_select ON %I', tbl);
  EXECUTE format(
    'CREATE POLICY tenant_isolation_select ON %I FOR SELECT TO pos_app USING (tenant_id = current_setting(''app.current_tenant_id'')::uuid)', tbl);
  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_insert ON %I', tbl);
  EXECUTE format(
    'CREATE POLICY tenant_isolation_insert ON %I FOR INSERT TO pos_app WITH CHECK (tenant_id = current_setting(''app.current_tenant_id'')::uuid)', tbl);
  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_update ON %I', tbl);
  EXECUTE format(
    'CREATE POLICY tenant_isolation_update ON %I FOR UPDATE TO pos_app USING (tenant_id = current_setting(''app.current_tenant_id'')::uuid) WITH CHECK (tenant_id = current_setting(''app.current_tenant_id'')::uuid)', tbl);
  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_delete ON %I', tbl);
  EXECUTE format(
    'CREATE POLICY tenant_isolation_delete ON %I FOR DELETE TO pos_app USING (tenant_id = current_setting(''app.current_tenant_id'')::uuid)', tbl);
  EXECUTE format('DROP POLICY IF EXISTS superadmin_full_access ON %I', tbl);
  EXECUTE format(
    'CREATE POLICY superadmin_full_access ON %I FOR ALL TO pos_superadmin USING (true) WITH CHECK (true)', tbl);

  IF has_outlet THEN
    EXECUTE format('DROP POLICY IF EXISTS outlet_scope ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY outlet_scope ON %I FOR ALL TO pos_app USING (
        tenant_id = current_setting(''app.current_tenant_id'')::uuid
        AND (
          current_setting(''app.current_outlet_scope'', true) = ''all''
          OR outlet_id::text = ANY(string_to_array(current_setting(''app.current_outlet_scope'', true), '',''))
        )
      )', tbl);
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tenant-scoped tables with outlet_id
SELECT _apply_tenant_rls('outlets', false);
SELECT _apply_tenant_rls('brands', false);
SELECT _apply_tenant_rls('brand_settings', false);
SELECT _apply_tenant_rls('owners', false);
SELECT _apply_tenant_rls('business_partnerships', false);
SELECT _apply_tenant_rls('partners', false);
SELECT _apply_tenant_rls('partner_profit_reports', false);
SELECT _apply_tenant_rls('brand_hq', false);
SELECT _apply_tenant_rls('franchise_owners', false);
SELECT _apply_tenant_rls('license_keys');
SELECT _apply_tenant_rls('devices');
SELECT _apply_tenant_rls('device_heartbeats');
SELECT _apply_tenant_rls('registers');
SELECT _apply_tenant_rls('business_days');
SELECT _apply_tenant_rls('daily_settlements');
SELECT _apply_tenant_rls('daily_cash_books');
SELECT _apply_tenant_rls('cash_book_entries');
SELECT _apply_tenant_rls('users', false);
SELECT _apply_tenant_rls('role_permission_sets', false);
SELECT _apply_tenant_rls('user_permission_overrides', false);
SELECT _apply_tenant_rls('user_role_assignments');
SELECT _apply_tenant_rls('user_login_restrictions', false);
SELECT _apply_tenant_rls('user_shift_sessions');
SELECT _apply_tenant_rls('pin_override_logs');
SELECT _apply_tenant_rls('blocked_users_log', false);
SELECT _apply_tenant_rls('staff_attendance');
SELECT _apply_tenant_rls('table_sections');
SELECT _apply_tenant_rls('floor_tables');
SELECT _apply_tenant_rls('table_reservations');
SELECT _apply_tenant_rls('menu_departments', false);
SELECT _apply_tenant_rls('menu_categories', false);
SELECT _apply_tenant_rls('menu_items', false);
SELECT _apply_tenant_rls('item_variants', false);
SELECT _apply_tenant_rls('modifier_groups', false);
SELECT _apply_tenant_rls('modifiers', false);
SELECT _apply_tenant_rls('item_modifier_groups', false);
SELECT _apply_tenant_rls('product_platform_prices', false);
SELECT _apply_tenant_rls('combo_meals', false);
SELECT _apply_tenant_rls('combo_items', false);
SELECT _apply_tenant_rls('outlet_menu_overrides');
SELECT _apply_tenant_rls('item_availability_toggles');
SELECT _apply_tenant_rls('menu_versions', false);
SELECT _apply_tenant_rls('pricing_schedules');
SELECT _apply_tenant_rls('orders');
SELECT _apply_tenant_rls('order_items');
SELECT _apply_tenant_rls('order_item_modifiers', false);
SELECT _apply_tenant_rls('order_status_history', false);
SELECT _apply_tenant_rls('hold_orders');
SELECT _apply_tenant_rls('order_discounts', false);
SELECT _apply_tenant_rls('kitchen_stations');
SELECT _apply_tenant_rls('kitchen_printers');
SELECT _apply_tenant_rls('kitchen_tickets');
SELECT _apply_tenant_rls('kitchen_ticket_items', false);
SELECT _apply_tenant_rls('payments');
SELECT _apply_tenant_rls('cash_drawer_sessions');
SELECT _apply_tenant_rls('cash_drawer_events');
SELECT _apply_tenant_rls('expenses');
SELECT _apply_tenant_rls('expense_categories', false);
SELECT _apply_tenant_rls('bank_deposits');
SELECT _apply_tenant_rls('credit_notes');
SELECT _apply_tenant_rls('fiscal_invoices');
SELECT _apply_tenant_rls('outlet_tax_authorities');
SELECT _apply_tenant_rls('petty_cash');
SELECT _apply_tenant_rls('petty_cash_transactions');
SELECT _apply_tenant_rls('due_orders');
SELECT _apply_tenant_rls('corporate_accounts', false);
SELECT _apply_tenant_rls('discount_rules', false);
SELECT _apply_tenant_rls('voids');
SELECT _apply_tenant_rls('refunds');
SELECT _apply_tenant_rls('sale_returns');
SELECT _apply_tenant_rls('delivery_zones');
SELECT _apply_tenant_rls('riders');
SELECT _apply_tenant_rls('dispatchers');
SELECT _apply_tenant_rls('delivery_orders');
SELECT _apply_tenant_rls('third_party_platform_configs');
SELECT _apply_tenant_rls('third_party_item_mappings');
SELECT _apply_tenant_rls('rider_cod_reconciliations');
SELECT _apply_tenant_rls('inventory_items');
SELECT _apply_tenant_rls('inventory_batches');
SELECT _apply_tenant_rls('inventory_movements');
SELECT _apply_tenant_rls('recipes', false);
SELECT _apply_tenant_rls('recipe_ingredients', false);
SELECT _apply_tenant_rls('suppliers', false);
SELECT _apply_tenant_rls('supplier_stalls', false);
SELECT _apply_tenant_rls('purchase_orders');
SELECT _apply_tenant_rls('purchase_order_items', false);
SELECT _apply_tenant_rls('vendor_payments');
SELECT _apply_tenant_rls('stock_adjustments');
SELECT _apply_tenant_rls('waste_logs');
SELECT _apply_tenant_rls('stock_issues');
SELECT _apply_tenant_rls('stock_issue_items', false);
SELECT _apply_tenant_rls('stock_returns');
SELECT _apply_tenant_rls('stock_return_items', false);
SELECT _apply_tenant_rls('raw_material_sales');
SELECT _apply_tenant_rls('customers', false);
SELECT _apply_tenant_rls('loyalty_programs', false);
SELECT _apply_tenant_rls('loyalty_tiers', false);
SELECT _apply_tenant_rls('loyalty_transactions', false);
SELECT _apply_tenant_rls('marketing_campaigns', false);
SELECT _apply_tenant_rls('data_deletion_requests', false);
SELECT _apply_tenant_rls('review_forms');
SELECT _apply_tenant_rls('review_responses');
SELECT _apply_tenant_rls('scheduled_reports', false);
SELECT _apply_tenant_rls('saved_reports', false);
SELECT _apply_tenant_rls('compliance_audit_exports');
SELECT _apply_tenant_rls('notifications');
SELECT _apply_tenant_rls('notification_preferences', false);
SELECT _apply_tenant_rls('whatsapp_notification_logs', false);
SELECT _apply_tenant_rls('sync_sessions', false);
SELECT _apply_tenant_rls('conflict_logs', false);
SELECT _apply_tenant_rls('franchise_agreements');
SELECT _apply_tenant_rls('franchise_royalty_invoices');
SELECT _apply_tenant_rls('hq_visibility_rules', false);
SELECT _apply_tenant_rls('thermal_printers');
SELECT _apply_tenant_rls('print_jobs');

-- Helper kept for future migrations
-- DROP FUNCTION _apply_tenant_rls(TEXT, BOOLEAN);

-- ═══════════════════════════════════════════════════════════════════════════
-- 6. AUDIT LOG IMMUTABILITY   (plan Part 3.1)
-- ═══════════════════════════════════════════════════════════════════════════

-- tenant-scoped audit_logs: SELECT + INSERT only
REVOKE UPDATE, DELETE ON audit_logs FROM pos_app, pos_superadmin;

-- platform_audit_logs: SELECT + INSERT only
REVOKE UPDATE, DELETE ON platform_audit_logs FROM pos_app, pos_superadmin;

-- ═══════════════════════════════════════════════════════════════════════════
-- 7. UNIQUE CONSTRAINTS   (composite, not expressible in Drizzle pgTable)
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE outlets DROP CONSTRAINT IF EXISTS uq_outlets_tenant_code;
ALTER TABLE outlets ADD CONSTRAINT uq_outlets_tenant_code UNIQUE (tenant_id, code);
ALTER TABLE brands DROP CONSTRAINT IF EXISTS uq_brands_tenant_slug;
ALTER TABLE brands ADD CONSTRAINT uq_brands_tenant_slug UNIQUE (tenant_id, slug);
ALTER TABLE business_days DROP CONSTRAINT IF EXISTS uq_biz_days_outlet_date;
ALTER TABLE business_days ADD CONSTRAINT uq_biz_days_outlet_date UNIQUE (outlet_id, business_date);
ALTER TABLE role_permission_sets DROP CONSTRAINT IF EXISTS uq_role_perm_tenant_key;
ALTER TABLE role_permission_sets ADD CONSTRAINT uq_role_perm_tenant_key UNIQUE (tenant_id, role_key);
ALTER TABLE user_permission_overrides DROP CONSTRAINT IF EXISTS uq_user_perm_override;
ALTER TABLE user_permission_overrides ADD CONSTRAINT uq_user_perm_override UNIQUE (user_id, permission_key);
ALTER TABLE app_versions DROP CONSTRAINT IF EXISTS uq_app_versions;
ALTER TABLE app_versions ADD CONSTRAINT uq_app_versions UNIQUE (app_name, version_semver, release_channel);
ALTER TABLE client_feature_overrides DROP CONSTRAINT IF EXISTS pk_client_feature_overrides;
ALTER TABLE client_feature_overrides ADD CONSTRAINT pk_client_feature_overrides PRIMARY KEY (client_id, feature_key);

-- ═══════════════════════════════════════════════════════════════════════════
-- 8. DONE
-- ═══════════════════════════════════════════════════════════════════════════
