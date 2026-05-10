/**
 * Super Admin domain schema — plan Part 2.1
 * Tables: superadmin_users, subscription_plans, feature_flags,
 *         client_feature_overrides, platform_invoices, platform_audit_logs,
 *         support_tickets, support_ticket_messages, branch_online_status, app_versions
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, inet, jsonb, bigserial, date, numeric, index
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ─── Enums ────────────────────────────────────────────────────────────────────
export const subscriptionBillingCycleEnum = pgEnum('subscription_billing_cycle', [
  'monthly', 'quarterly', 'yearly',
]);
export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'trial', 'active', 'past_due', 'suspended', 'cancelled',
]);
export const ticketStatusEnum = pgEnum('ticket_status', [
  'open', 'pending_client', 'pending_support', 'resolved', 'closed',
]);
export const ticketPriorityEnum = pgEnum('ticket_priority', [
  'low', 'normal', 'high', 'urgent',
]);

// ─── superadmin_users ─────────────────────────────────────────────────────────
export const superadminUsers = pgTable('superadmin_users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(),
  totpSecret: text('totp_secret'),
  totpEnabled: boolean('totp_enabled').notNull().default(false),
  ipWhitelist: text('ip_whitelist').array().notNull().default(sql`'{}'`),
  failedLoginCount: integer('failed_login_count').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  lastLoginIp: inet('last_login_ip'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── subscription_plans ───────────────────────────────────────────────────────
export const subscriptionPlans = pgTable('subscription_plans', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  code: text('code').notNull().unique(),
  displayName: text('display_name').notNull(),
  description: text('description'),
  basePricePkr: numeric('base_price_pkr', { precision: 14, scale: 2 }).notNull(),
  perBranchPricePkr: numeric('per_branch_price_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  perDevicePricePkr: numeric('per_device_price_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  maxBranches: integer('max_branches'),
  maxDevicesPerBranch: integer('max_devices_per_branch'),
  defaultBillingCycle: subscriptionBillingCycleEnum('default_billing_cycle').notNull().default('monthly'),
  isActive: boolean('is_active').notNull().default(true),
  isPublic: boolean('is_public').notNull().default(true),
  featureDefaults: jsonb('feature_defaults').notNull().default(sql`'{}'`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── feature_flags ────────────────────────────────────────────────────────────
export const featureFlags = pgTable('feature_flags', {
  key: text('key').primaryKey(),
  displayName: text('display_name').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  defaultEnabled: boolean('default_enabled').notNull().default(true),
  appliesToArch: text('applies_to_arch').array().notNull().default(sql`ARRAY['A','B','C']`),
  requiresPlanCodes: text('requires_plan_codes').array(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── platform_invoices ────────────────────────────────────────────────────────
export const platformInvoices = pgTable('platform_invoices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clientId: uuid('client_id').notNull(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  periodStart: date('period_start').notNull(),
  periodEnd: date('period_end').notNull(),
  subtotalPkr: numeric('subtotal_pkr', { precision: 14, scale: 2 }).notNull(),
  taxPkr: numeric('tax_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  totalPkr: numeric('total_pkr', { precision: 14, scale: 2 }).notNull(),
  amountPaidPkr: numeric('amount_paid_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  status: text('status').notNull(),
  dueDate: date('due_date').notNull(),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  paymentMethod: text('payment_method'),
  paymentReference: text('payment_reference'),
  lineItems: jsonb('line_items').notNull(),
  pdfUrl: text('pdf_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── platform_audit_logs ──────────────────────────────────────────────────────
export const platformAuditLogs = pgTable('platform_audit_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  actorType: text('actor_type').notNull(),
  actorId: uuid('actor_id'),
  clientId: uuid('client_id'),
  outletId: uuid('outlet_id'),
  module: text('module').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type'),
  resourceId: text('resource_id'),
  beforeState: jsonb('before_state'),
  afterState: jsonb('after_state'),
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  requestId: uuid('request_id'),
  description: text('description'),
  metadata: jsonb('metadata').notNull().default(sql`'{}'`),
}, (table) => {
  return {
    occurredAtIdx: index('idx_pal_occurred_at').on(table.occurredAt),
    clientIdIdx: index('idx_pal_client_id').on(table.clientId),
  };
});

// ─── support_tickets ──────────────────────────────────────────────────────────
export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  ticketNumber: text('ticket_number').notNull().unique(),
  clientId: uuid('client_id').notNull(),
  openedByUserId: uuid('opened_by_user_id'),
  assignedToSuperadminId: uuid('assigned_to_superadmin_id'),
  subject: text('subject').notNull(),
  category: text('category').notNull(),
  priority: ticketPriorityEnum('priority').notNull().default('normal'),
  status: ticketStatusEnum('status').notNull().default('open'),
  firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
}, (table) => {
  return {
    statusIdx: index('idx_st_status').on(table.status),
    priorityIdx: index('idx_st_priority').on(table.priority),
    clientIdIdx: index('idx_st_client_id').on(table.clientId),
  };
});

// ─── support_ticket_messages ──────────────────────────────────────────────────
export const supportTicketMessages = pgTable('support_ticket_messages', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  ticketId: uuid('ticket_id').notNull(),
  authorType: text('author_type').notNull(),
  authorId: uuid('author_id'),
  body: text('body').notNull(),
  attachments: jsonb('attachments').notNull().default(sql`'[]'`),
  isInternal: boolean('is_internal').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── branch_online_status ─────────────────────────────────────────────────────
export const branchOnlineStatus = pgTable('branch_online_status', {
  outletId: uuid('outlet_id').primaryKey(),
  clientId: uuid('client_id').notNull(),
  isOnline: boolean('is_online').notNull().default(false),
  lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }),
  lastOnlineAt: timestamp('last_online_at', { withTimezone: true }),
  lastOfflineAt: timestamp('last_offline_at', { withTimezone: true }),
  activeDevicesCount: integer('active_devices_count').notNull().default(0),
  consecutiveOfflineMinutes: integer('consecutive_offline_minutes').notNull().default(0),
  alertSentOwner: boolean('alert_sent_owner').notNull().default(false),
  alertSentSuperadmin: boolean('alert_sent_superadmin').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
}, (table) => {
  return {
    isOnlineIdx: index('idx_bos_is_online').on(table.isOnline),
    lastHeartbeatIdx: index('idx_bos_last_heartbeat').on(table.lastHeartbeatAt),
  };
});

// ─── app_versions ─────────────────────────────────────────────────────────────
export const appVersions = pgTable('app_versions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  appName: text('app_name').notNull(),
  versionSemver: text('version_semver').notNull(),
  releaseChannel: text('release_channel').notNull(),
  releasedAt: timestamp('released_at', { withTimezone: true }).notNull().default(sql`now()`),
  downloadUrl: text('download_url'),
  sha256Checksum: text('sha256_checksum'),
  releaseNotes: text('release_notes'),
  isMinimumRequired: boolean('is_minimum_required').notNull().default(false),
  isYanked: boolean('is_yanked').notNull().default(false),
});


