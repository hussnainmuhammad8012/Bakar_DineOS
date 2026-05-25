-- Migration: Add missing RLS policies
-- Applies RLS policies to tables that were missing them in bootstrap.

SELECT _apply_tenant_rls('event_outbox', false);
SELECT _apply_tenant_rls('outlet_operating_hours', true);
SELECT _apply_tenant_rls('outlet_tax_profiles', true);
SELECT _apply_tenant_rls('receipt_templates', false);
SELECT _apply_tenant_rls('theme_configs', true);
SELECT _apply_tenant_rls('third_party_webhook_logs', true);
SELECT _apply_tenant_rls('whatsapp_templates', false);
SELECT _apply_tenant_rls('aggregator_configs', true);
SELECT _apply_tenant_rls('item_86_events', true);
