/**
 * Customer Loyalty domain schema — plan Part 2.x (loyalty)
 * Feature-flagged: loyalty_program
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer,
  timestamp, jsonb, numeric, date,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name'),
  phone: text('phone'),
  email: text('email'),
  cnic: text('cnic'),
  dateOfBirth: date('date_of_birth'),
  preferredLocale: text('preferred_locale').notNull().default('en-PK'),
  loyaltyPoints: numeric('loyalty_points', { precision: 14, scale: 2 }).notNull().default('0'),
  totalSpentPkr: numeric('total_spent_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  totalOrders: integer('total_orders').notNull().default(0),
  isBlocked: boolean('is_blocked').notNull().default(false),
  marketingOptIn: boolean('marketing_opt_in').notNull().default(false),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const loyaltyPrograms = pgTable('loyalty_programs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  pointsPerPkr: numeric('points_per_pkr', { precision: 10, scale: 4 }).notNull().default('1'),
  pkrPerPoint: numeric('pkr_per_point', { precision: 10, scale: 4 }).notNull().default('1'),
  minRedeemPoints: numeric('min_redeem_points', { precision: 14, scale: 2 }).notNull().default('100'),
  expiryDays: integer('expiry_days'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const loyaltyTiers = pgTable('loyalty_tiers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  programId: uuid('program_id').notNull(),
  name: text('name').notNull(),
  minPoints: numeric('min_points', { precision: 14, scale: 2 }).notNull(),
  multiplier: numeric('multiplier', { precision: 5, scale: 2 }).notNull().default('1'),
  benefits: jsonb('benefits').notNull().default(sql`'[]'`),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const loyaltyTransactions = pgTable('loyalty_transactions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  customerId: uuid('customer_id').notNull(),
  programId: uuid('program_id').notNull(),
  transactionType: text('transaction_type').notNull(),
  points: numeric('points', { precision: 14, scale: 2 }).notNull(),
  orderId: text('order_id'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
});

export const marketingCampaigns = pgTable('marketing_campaigns', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  channel: text('channel').notNull(),
  segmentRules: jsonb('segment_rules').notNull().default(sql`'{}'`),
  messageTemplate: text('message_template').notNull(),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  status: text('status').notNull().default('draft'),
  recipientCount: integer('recipient_count').notNull().default(0),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const dataDeletionRequests = pgTable('data_deletion_requests', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  customerId: uuid('customer_id').notNull(),
  requestedBy: uuid('requested_by'),
  reason: text('reason'),
  status: text('status').notNull().default('pending'),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const loyaltyRewards = pgTable('loyalty_rewards', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  programId: uuid('program_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  pointsRequired: numeric('points_required', { precision: 14, scale: 2 }).notNull(),
  rewardType: text('reward_type').notNull().default('discount'), // 'free_item', 'discount', 'voucher'
  rewardValue: numeric('reward_value', { precision: 14, scale: 2 }), // % discount or fixed PKR
  menuItemId: uuid('menu_item_id'), // if free_item
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});


