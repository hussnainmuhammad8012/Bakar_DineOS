/**
 * Inter-Branch Stock Transfer schema — TRANSFORMATION_PLAN Phase 6
 * Tables: stock_transfers, stock_transfer_lines
 */
import {
  pgTable, pgEnum, uuid, text, numeric, timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const stockTransferStatusEnum = pgEnum('stock_transfer_status', [
  'draft', 'dispatched', 'in_transit', 'received', 'received_with_discrepancy', 'cancelled',
]);

export const stockTransfers = pgTable('stock_transfers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  fromOutletId: uuid('from_outlet_id').notNull(),
  toOutletId: uuid('to_outlet_id').notNull(),
  status: stockTransferStatusEnum('status').notNull().default('draft'),
  dispatchedBy: uuid('dispatched_by'),
  dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
  receivedBy: uuid('received_by'),
  receivedAt: timestamp('received_at', { withTimezone: true }),
  approvedBy: uuid('approved_by'),
  senderWacSnapshot: jsonb('sender_wac_snapshot').notNull().default(sql`'{}'`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const stockTransferLines = pgTable('stock_transfer_lines', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  transferId: uuid('transfer_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  dispatchedQty: numeric('dispatched_qty', { precision: 14, scale: 4 }).notNull(),
  dispatchedWac: numeric('dispatched_wac', { precision: 14, scale: 4 }).notNull(),
  receivedQty: numeric('received_qty', { precision: 14, scale: 4 }),
  discrepancyQty: numeric('discrepancy_qty', { precision: 14, scale: 4 }),
  discrepancyResolvedBy: uuid('discrepancy_resolved_by'),
  resolutionReason: text('resolution_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});
