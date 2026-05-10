/**
 * Theme & Config domain schema — plan Part 15
 * Tables: theme_configs, receipt_templates
 */
import {
  pgTable, uuid, text, boolean,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const themeConfigs = pgTable('theme_configs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id'),
  outletId: uuid('outlet_id'),
  scope: text('scope').notNull().default('tenant'),
  lightTokens: jsonb('light_tokens').notNull().default(sql`'{}'`),
  darkTokens: jsonb('dark_tokens').notNull().default(sql`'{}'`),
  logoUrl: text('logo_url'),
  defaultMode: text('default_mode').notNull().default('system'),
  updatedBy: uuid('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const receiptTemplates = pgTable('receipt_templates', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id'),
  name: text('name').notNull(),
  language: text('language').notNull().default('en'),
  templateBody: text('template_body').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});


