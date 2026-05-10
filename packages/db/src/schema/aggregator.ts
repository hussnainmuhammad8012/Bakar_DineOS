/**
 * Aggregator Integration & Item 86 schema — TRANSFORMATION_PLAN Phase 8
 * Tables: aggregator_configs, item_86_events
 */
import {
  pgTable, pgEnum, uuid, text, boolean, numeric, timestamp,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const platformEnum = pgEnum('aggregator_platform', [
  'foodpanda', 'careem', 'custom',
]);

export const taxTreatmentEnum = pgEnum('tax_treatment', [
  'inclusive', 'exclusive',
]);

export const aggregatorConfigs = pgTable('aggregator_configs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  platform: platformEnum('platform').notNull(),
  commissionPct: numeric('commission_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  settlementCycleDays: numeric('settlement_cycle_days', { precision: 5, scale: 2 }).notNull().default('7'),
  taxTreatment: taxTreatmentEnum('tax_treatment').notNull().default('exclusive'),
  apiKeyEncrypted: text('api_key_encrypted'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const item86Events = pgTable('item_86_events', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
  stationId: uuid('station_id'),
  triggeredBy: uuid('triggered_by').notNull(),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }).notNull().default(sql`now()`),
  reason: text('reason'),
  reversedBy: uuid('reversed_by'),
  reversedAt: timestamp('reversed_at', { withTimezone: true }),
  reversalBasis: text('reversal_basis'), // 'grn' | 'transfer' | 'manual'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});
