/**
 * Reporting domain schema — plan Part 2.x (reporting)
 * Tables: scheduled_reports, saved_reports, event_outbox
 */
import {
  pgTable, uuid, text, boolean,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const scheduledReports = pgTable('scheduled_reports', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  reportKey: text('report_key').notNull(),
  name: text('name').notNull(),
  filters: jsonb('filters').notNull().default(sql`'{}'`),
  format: text('format').notNull().default('pdf'),
  cronExpression: text('cron_expression').notNull(),
  recipientUserIds: uuid('recipient_user_ids').array().notNull().default(sql`'{}'`),
  recipientEmails: text('recipient_emails').array().notNull().default(sql`'{}'`),
  isActive: boolean('is_active').notNull().default(true),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  nextRunAt: timestamp('next_run_at', { withTimezone: true }),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const savedReports = pgTable('saved_reports', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  reportKey: text('report_key').notNull(),
  name: text('name').notNull(),
  filters: jsonb('filters').notNull().default(sql`'{}'`),
  format: text('format').notNull().default('json'),
  fileUrl: text('file_url'),
  generatedAt: timestamp('generated_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// Outbox pattern for WebSocket events (plan Part 16.4)
export const eventOutbox = pgTable('event_outbox', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id'),
  event: text('event').notNull(),
  envelope: jsonb('envelope').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
});


