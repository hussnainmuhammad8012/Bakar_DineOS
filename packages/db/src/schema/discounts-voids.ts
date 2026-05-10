/**
 * Discounts & Voids domain schema — plan Part 2.x
 * Tables: discount_rules, voids, refunds, sale_returns
 */
import {
  pgTable, uuid, text, boolean,
  timestamp, jsonb, numeric,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const discountRules = pgTable('discount_rules', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  discountType: text('discount_type').notNull(),
  value: numeric('value', { precision: 10, scale: 4 }).notNull(),
  appliesToOrderTypes: text('applies_to_order_types').array().notNull().default(sql`'{}'`),
  requiresManagerPin: boolean('requires_manager_pin').notNull().default(false),
  maxUsesPerDay: text('max_uses_per_day'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
});

export const voids = pgTable('voids', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id'),
  orderItemId: text('order_item_id'),
  voidType: text('void_type').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  requestedBy: uuid('requested_by').notNull(),
  approvedBy: uuid('approved_by'),
  pinOverrideId: uuid('pin_override_id'),
  status: text('status').notNull().default('pending'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('pending'),
});

export const refunds = pgTable('refunds', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull(),
  paymentId: text('payment_id').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  refundMethod: text('refund_method').notNull(),
  isCrossTender: boolean('is_cross_tender').notNull().default(false),
  overrideToken1Jti: uuid('override_token_1_jti'),
  overrideToken2Jti: uuid('override_token_2_jti'),
  approvedBy: uuid('approved_by').notNull(),
  pinOverrideId: uuid('pin_override_id'),
  processedAt: timestamp('processed_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const saleReturns = pgTable('sale_returns', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  originalOrderId: text('original_order_id').notNull(),
  returnOrderId: text('return_order_id'),
  reason: text('reason').notNull(),
  totalReturnPkr: numeric('total_return_pkr', { precision: 14, scale: 2 }).notNull(),
  fiscalCreditNoteNumber: text('fiscal_credit_note_number'),
  processedBy: uuid('processed_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


