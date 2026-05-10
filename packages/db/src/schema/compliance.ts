/**
 * Compliance domain schema — plan Part 2.x (compliance)
 * Tables: fiscal_invoice_queues (alias of fiscal_invoices in payments-money),
 *         outlet_tax_authorities already in payments-money.
 *         This file holds the compliance-specific audit export table.
 */
import {
  pgTable, uuid, text, boolean,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const complianceAuditExports = pgTable('compliance_audit_exports', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id'),
  exportType: text('export_type').notNull(),
  fromDate: text('from_date').notNull(),
  toDate: text('to_date').notNull(),
  fileUrl: text('file_url'),
  signatureHash: text('signature_hash'),
  status: text('status').notNull().default('pending'),
  requestedBy: uuid('requested_by').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


