/**
 * Business Day domain schema — plan Part 2.3
 * Tables: business_days, daily_settlements, daily_cash_books, cash_book_entries
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer,
  timestamp, jsonb, numeric, date,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const businessDayStatusEnum = pgEnum('business_day_status', [
  'draft', 'open', 'closed', 'locked',
]);
export const cashEntryKindEnum = pgEnum('cash_entry_kind', [
  'opening_float', 'order_payment', 'refund', 'expense',
  'petty_cash', 'bank_deposit', 'adjustment', 'closing_count',
]);

export const businessDays = pgTable('business_days', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  businessDate: date('business_date').notNull(),
  status: businessDayStatusEnum('status').notNull().default('draft'),
  openedAt: timestamp('opened_at', { withTimezone: true }),
  startedAt: timestamp('started_at', { withTimezone: true }),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  lockedAt: timestamp('locked_at', { withTimezone: true }),
  openingCashFloatPkr: numeric('opening_cash_float_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  closingCashCountedPkr: numeric('closing_cash_counted_pkr', { precision: 14, scale: 2 }),
  variancePkr: numeric('variance_pkr', { precision: 14, scale: 2 }),
  varianceReason: text('variance_reason'),
  openedBy: uuid('opened_by'),
  closedBy: uuid('closed_by'),
  reopenedBy: uuid('reopened_by'),
  reopenedAt: timestamp('reopened_at', { withTimezone: true }),
  reopenReason: text('reopen_reason'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const dailySettlements = pgTable('daily_settlements', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  businessDayId: uuid('business_day_id').notNull().unique(),
  outletId: uuid('outlet_id').notNull(),
  totalOrdersCount: integer('total_orders_count').notNull().default(0),
  totalRevenuePkr: numeric('total_revenue_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  cashCollectedPkr: numeric('cash_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  cardCollectedPkr: numeric('card_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  jazzcashCollectedPkr: numeric('jazzcash_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  easypaisaCollectedPkr: numeric('easypaisa_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  sadapayCollectedPkr: numeric('sadapay_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  raastCollectedPkr: numeric('raast_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  dueUnpaidPkr: numeric('due_unpaid_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  thirdPartyPkr: numeric('third_party_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  totalDiscountsPkr: numeric('total_discounts_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  totalVoidsPkr: numeric('total_voids_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  totalRefundsPkr: numeric('total_refunds_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  gstCollectedPkr: numeric('gst_collected_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  serviceChargesPkr: numeric('service_charges_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  expensesPkr: numeric('expenses_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  bankDepositPkr: numeric('bank_deposit_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  pettyCashOutPkr: numeric('petty_cash_out_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  expectedCashInDrawerPkr: numeric('expected_cash_in_drawer_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  rawBreakdown: jsonb('raw_breakdown').notNull().default(sql`'{}'`),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const dailyCashBooks = pgTable('daily_cash_books', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  businessDayId: uuid('business_day_id').notNull().unique(),
  outletId: uuid('outlet_id').notNull(),
  openingBalancePkr: numeric('opening_balance_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  cashInPkr: numeric('cash_in_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  cashOutPkr: numeric('cash_out_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  closingBalancePkr: numeric('closing_balance_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const cashBookEntries = pgTable('cash_book_entries', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  kind: cashEntryKindEnum('kind').notNull(),
  direction: text('direction').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  referenceType: text('reference_type'),
  referenceId: uuid('reference_id'),
  description: text('description'),
  recordedBy: uuid('recorded_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


