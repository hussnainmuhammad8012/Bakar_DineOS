/**
 * Reviews domain schema — plan Part 2.x (reviews)
 * Feature-flagged: reviews
 */
import {
  pgTable, uuid, text, boolean, smallint,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const reviewForms = pgTable('review_forms', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id'),
  name: text('name').notNull(),
  questions: jsonb('questions').notNull().default(sql`'[]'`),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const reviewResponses = pgTable('review_responses', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  formId: uuid('form_id').notNull(),
  orderId: text('order_id'),
  customerId: uuid('customer_id'),
  overallRating: smallint('overall_rating'),
  answers: jsonb('answers').notNull().default(sql`'[]'`),
  comment: text('comment'),
  isPublic: boolean('is_public').notNull().default(false),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
  responseText: text('response_text'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().default(sql`now()`),
});


