/**
 * Ownership Structure domain schema — plan Part 2.4
 * Tables: owners, business_partnerships, partners, partner_profit_reports,
 *         brand_hq, franchise_owners, franchise_agreements,
 *         franchise_royalty_invoices, hq_visibility_rules
 */
import {
  pgTable, uuid, text, boolean, integer,
  timestamp, jsonb, numeric, date,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Arch A
export const owners = pgTable('owners', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  cnic: text('cnic'),
  ownershipPct: numeric('ownership_pct', { precision: 5, scale: 2 }).notNull().default('100.00'),
  isPrimary: boolean('is_primary').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// Arch B
export const businessPartnerships = pgTable('business_partnerships', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  formationDate: date('formation_date'),
  agreementDocumentUrl: text('agreement_document_url'),
  profitDistributionMethod: text('profit_distribution_method').notNull(),
  customFormula: jsonb('custom_formula'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const partners = pgTable('partners', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  partnershipId: uuid('partnership_id').notNull(),
  userId: uuid('user_id').notNull(),
  partnerName: text('partner_name').notNull(),
  cnic: text('cnic'),
  sharePct: numeric('share_pct', { precision: 5, scale: 2 }).notNull(),
  joinedAt: date('joined_at').notNull(),
  exitedAt: date('exited_at'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const partnerProfitReports = pgTable('partner_profit_reports', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  partnershipId: uuid('partnership_id').notNull(),
  periodStart: date('period_start').notNull(),
  periodEnd: date('period_end').notNull(),
  totalRevenuePkr: numeric('total_revenue_pkr', { precision: 14, scale: 2 }).notNull(),
  totalExpensesPkr: numeric('total_expenses_pkr', { precision: 14, scale: 2 }).notNull(),
  netProfitPkr: numeric('net_profit_pkr', { precision: 14, scale: 2 }).notNull(),
  perPartnerBreakdown: jsonb('per_partner_breakdown').notNull(),
  isFinalized: boolean('is_finalized').notNull().default(false),
  finalizedBy: uuid('finalized_by'),
  finalizedAt: timestamp('finalized_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// Arch C
export const brandHq = pgTable('brand_hq', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  brandId: uuid('brand_id').notNull().unique(),
  hqName: text('hq_name').notNull(),
  hqOwnerUserId: uuid('hq_owner_user_id').notNull(),
  defaultRoyaltyPct: numeric('default_royalty_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  defaultMarketingFeePct: numeric('default_marketing_fee_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  menuPushStrategy: text('menu_push_strategy').notNull().default('manual'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const franchiseOwners = pgTable('franchise_owners', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  brandHqId: uuid('brand_hq_id').notNull(),
  userId: uuid('user_id').notNull(),
  franchiseeName: text('franchisee_name').notNull(),
  cnic: text('cnic'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const franchiseAgreements = pgTable('franchise_agreements', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  franchiseOwnerId: uuid('franchise_owner_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  agreementNumber: text('agreement_number').notNull(),
  signedDate: date('signed_date').notNull(),
  effectiveFrom: date('effective_from').notNull(),
  effectiveTo: date('effective_to'),
  royaltyPct: numeric('royalty_pct', { precision: 5, scale: 2 }).notNull(),
  marketingFeePct: numeric('marketing_fee_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  fixedMonthlyFeePkr: numeric('fixed_monthly_fee_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  agreementDocumentUrl: text('agreement_document_url'),
  isActive: boolean('is_active').notNull().default(true),
  terminatedAt: timestamp('terminated_at', { withTimezone: true }),
  terminationReason: text('termination_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const franchiseRoyaltyInvoices = pgTable('franchise_royalty_invoices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  franchiseAgreementId: uuid('franchise_agreement_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  periodStart: date('period_start').notNull(),
  periodEnd: date('period_end').notNull(),
  grossRevenuePkr: numeric('gross_revenue_pkr', { precision: 14, scale: 2 }).notNull(),
  royaltyPkr: numeric('royalty_pkr', { precision: 14, scale: 2 }).notNull(),
  marketingFeePkr: numeric('marketing_fee_pkr', { precision: 14, scale: 2 }).notNull(),
  fixedFeePkr: numeric('fixed_fee_pkr', { precision: 14, scale: 2 }).notNull(),
  totalDuePkr: numeric('total_due_pkr', { precision: 14, scale: 2 }).notNull(),
  paidPkr: numeric('paid_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  status: text('status').notNull(),
  dueDate: date('due_date').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const hqVisibilityRules = pgTable('hq_visibility_rules', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  brandHqId: uuid('brand_hq_id').notNull(),
  resourceType: text('resource_type').notNull(),
  visibilityLevel: text('visibility_level').notNull(),
  appliesToOutletId: uuid('applies_to_outlet_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


