/**
 * Cash Management & EOD domain schema — TRANSFORMATION_PLAN Phase 5
 * Tables: cash_movements, z_reports
 * See DESIGN_GUIDE.md for visual/UX consistency rules.
 */
import {
  pgTable, pgEnum, uuid, text, numeric, timestamp, index
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const cashMovementTypeEnum = pgEnum('cash_movement_type', [
  'pay_in', 'pay_out', 'float_drop', 'no_sale',
]);

export const zReportStatusEnum = pgEnum('z_report_status', [
  'generated', 'signed_off',
]);

export const cashMovements = pgTable('cash_movements', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  registerId: uuid('register_id').notNull(),
  sessionId: uuid('session_id').notNull(),
  type: cashMovementTypeEnum('type').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  performedBy: uuid('performed_by').notNull(),
  witnessedBy: uuid('witnessed_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
}, (table) => ({
  tenantSessionIdx: index("cash_movements_tenant_session_idx").on(table.tenantId, table.sessionId),
  createdAtIdx: index("cash_movements_created_at_idx").on(table.createdAt),
}));

export const zReports = pgTable('z_reports', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  generatedBy: uuid('generated_by').notNull(),
  signedOffBy: uuid('signed_off_by'),
  totalSales: numeric('total_sales', { precision: 14, scale: 2 }).notNull().default('0'),
  totalRefunds: numeric('total_refunds', { precision: 14, scale: 2 }).notNull().default('0'),
  totalVoids: numeric('total_voids', { precision: 14, scale: 2 }).notNull().default('0'),
  totalCancels: numeric('total_cancels', { precision: 14, scale: 2 }).notNull().default('0'),
  cashExpected: numeric('cash_expected', { precision: 14, scale: 2 }).notNull().default('0'),
  cashActual: numeric('cash_actual', { precision: 14, scale: 2 }).notNull().default('0'),
  variance: numeric('variance', { precision: 14, scale: 2 }).notNull().default('0'),
  status: zReportStatusEnum('status').notNull().default('generated'),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().default(sql`now()`),
  signedOffAt: timestamp('signed_off_at', { withTimezone: true }),
}, (table) => ({
  tenantOutletIdx: index("z_reports_tenant_outlet_idx").on(table.tenantId, table.outletId),
  businessDayIdx: index("z_reports_business_day_idx").on(table.businessDayId),
  generatedAtIdx: index("z_reports_generated_at_idx").on(table.generatedAt),
}));
