/**
 * Payments & Money domain schema — plan Part 2.x (payments)
 * Tables: payments, cash_drawer_sessions, cash_drawer_events,
 *         voids, refunds, sale_returns, expenses, expense_categories,
 *         bank_deposits, petty_cash, petty_cash_transactions,
 *         due_orders, corporate_accounts, credit_notes,
 *         fiscal_invoices, outlet_tax_authorities
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, numeric, date, bigserial, index
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const paymentMethodEnum = pgEnum('payment_method', [
  'cash', 'card', 'jazzcash', 'easypaisa', 'sadapay', 'raast',
  'due_tab', 'corporate_account', 'credit_note', 'loyalty_points', 'split',
]);
export const fiscalInvoiceStatusEnum = pgEnum('fiscal_invoice_status', [
  'queued', 'submitted', 'accepted', 'rejected', 'failed',
  'abandoned', 'requires_manual_review',
]);

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  method: paymentMethodEnum('method').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  changePkr: numeric('change_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  referenceNumber: text('reference_number'),
  providerTransactionId: text('provider_transaction_id'),
  providerStatus: text('provider_status'),
  providerResponse: jsonb('provider_response'),
  isVoided: boolean('is_voided').notNull().default(false),
  voidedAt: timestamp('voided_at', { withTimezone: true }),
  voidedBy: uuid('voided_by'),
  voidReason: text('void_reason'),
  cashDrawerSessionId: uuid('cash_drawer_session_id'),
  deviceId: uuid('device_id').notNull(),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by').notNull(),
}, (table) => ({
  tenantOrderIdx: index("payments_tenant_order_idx").on(table.tenantId, table.orderId),
  tenantBusinessDayIdx: index("payments_tenant_business_day_idx").on(table.tenantId, table.businessDayId),
  createdAtIdx: index("payments_created_at_idx").on(table.createdAt),
}));

export const cashDrawerSessions = pgTable('cash_drawer_sessions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  registerId: uuid('register_id').notNull(),
  deviceId: uuid('device_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  shiftSessionId: uuid('shift_session_id'),
  openedBy: uuid('opened_by').notNull(),
  openedAt: timestamp('opened_at', { withTimezone: true }).notNull().default(sql`now()`),
  openingFloatPkr: numeric('opening_float_pkr', { precision: 14, scale: 2 }).notNull(),
  closedBy: uuid('closed_by'),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  countedCashPkr: numeric('counted_cash_pkr', { precision: 14, scale: 2 }),
  expectedCashPkr: numeric('expected_cash_pkr', { precision: 14, scale: 2 }),
  variancePkr: numeric('variance_pkr', { precision: 14, scale: 2 }),
  varianceReason: text('variance_reason'),
  noSaleCount: integer('no_sale_count').notNull().default(0),
  hlcTimestamp: text('hlc_timestamp').notNull(),
}, (table) => ({
  tenantRegisterIdx: index("cash_drawer_sessions_tenant_register_idx").on(table.tenantId, table.registerId),
  tenantBusinessDayIdx: index("cash_drawer_sessions_tenant_business_day_idx").on(table.tenantId, table.businessDayId),
}));

export const cashDrawerEvents = pgTable('cash_drawer_events', {
  id: text('id').primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  sessionId: uuid('session_id').notNull(),
  eventType: text('event_type').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  referenceOrderId: text('reference_order_id'),
  note: text('note'),
  performedBy: uuid('performed_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('pending'),
}, (table) => ({
  tenantSessionIdx: index("cash_drawer_events_tenant_session_idx").on(table.tenantId, table.sessionId),
  occurredAtIdx: index("cash_drawer_events_occurred_at_idx").on(table.occurredAt),
}));

export const expenses = pgTable('expenses', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  categoryId: uuid('category_id'),
  description: text('description').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  receiptUrl: text('receipt_url'),
  approvedBy: uuid('approved_by'),
  recordedBy: uuid('recorded_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const expenseCategories = pgTable('expense_categories', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const bankDeposits = pgTable('bank_deposits', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  bankName: text('bank_name'),
  depositSlipNumber: text('deposit_slip_number'),
  depositSlipUrl: text('deposit_slip_url'),
  depositedBy: uuid('deposited_by').notNull(),
  depositedAt: timestamp('deposited_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const creditNotes = pgTable('credit_notes', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  originalOrderId: text('original_order_id'),
  customerId: uuid('customer_id'),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  remainingPkr: numeric('remaining_pkr', { precision: 14, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  issuedBy: uuid('issued_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const fiscalInvoices = pgTable('fiscal_invoices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull().unique(),
  taxAuthority: text('tax_authority').notNull(),
  status: fiscalInvoiceStatusEnum('status').notNull().default('queued'),
  invoiceNumber: text('invoice_number'),
  qrData: text('qr_data'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  rejectedAt: timestamp('rejected_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  retryCount: smallint('retry_count').notNull().default(0),
  nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
  abandonedAt: timestamp('abandoned_at', { withTimezone: true }),
  abandonedBy: uuid('abandoned_by'),
  abandonReason: text('abandon_reason'),
  payload: jsonb('payload').notNull(),
  providerResponse: jsonb('provider_response'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const outletTaxAuthorities = pgTable('outlet_tax_authorities', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  authorityCode: text('authority_code').notNull(),
  isEnabled: boolean('is_enabled').notNull().default(false),
  posId: text('pos_id'),
  encryptedApiKey: text('encrypted_api_key'),
  encryptedApiSecret: text('encrypted_api_secret'),
  lastTestAt: timestamp('last_test_at', { withTimezone: true }),
  lastTestOk: boolean('last_test_ok'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const pettyCash = pgTable('petty_cash', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  name: text('name').notNull(), // 'Main Petty Cash', etc.
  balancePkr: numeric('balance_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  limitPkr: numeric('limit_pkr', { precision: 14, scale: 2 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const pettyCashTransactions = pgTable('petty_cash_transactions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  pettyCashId: uuid('petty_cash_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  direction: text('direction').notNull(), // 'in' | 'out'
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  description: text('description').notNull(),
  receiptUrl: text('receipt_url'),
  approvedBy: uuid('approved_by'),
  recordedBy: uuid('recorded_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const dueOrders = pgTable('due_orders', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull(),
  customerId: uuid('customer_id'),
  customerName: text('customer_name'),
  customerPhone: text('customer_phone'),
  totalDuePkr: numeric('total_due_pkr', { precision: 14, scale: 2 }).notNull(),
  paidPkr: numeric('paid_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  remainingPkr: numeric('remaining_pkr', { precision: 14, scale: 2 }).notNull(),
  dueDate: date('due_date'),
  status: text('status').notNull().default('unpaid'), // 'unpaid' | 'partial' | 'settled'
  settledAt: timestamp('settled_at', { withTimezone: true }),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const corporateAccounts = pgTable('corporate_accounts', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  companyName: text('company_name').notNull(),
  contactName: text('contact_name'),
  contactPhone: text('contact_phone'),
  contactEmail: text('contact_email'),
  ntn: text('ntn'),
  creditLimitPkr: numeric('credit_limit_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  currentBalancePkr: numeric('current_balance_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  paymentTermsDays: smallint('payment_terms_days').notNull().default(30),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});


