/**
 * Floor & Tables domain schema — plan Part 2.x
 * Tables: table_sections, floor_tables, table_reservations
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, numeric,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const tableStatusEnum = pgEnum('table_status', [
  'available', 'occupied', 'reserved', 'cleaning', 'blocked',
]);

export const tableSections = pgTable('table_sections', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  name: text('name').notNull(),
  colorHex: text('color_hex'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const floorTables = pgTable('floor_tables', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  sectionId: uuid('section_id').notNull(),
  name: text('name').notNull(),
  capacity: smallint('capacity').notNull().default(4),
  status: tableStatusEnum('status').notNull().default('available'),
  posX: numeric('pos_x', { precision: 6, scale: 2 }),
  posY: numeric('pos_y', { precision: 6, scale: 2 }),
  shape: text('shape').notNull().default('rectangle'),
  isActive: boolean('is_active').notNull().default(true),
  hlcTimestamp: text('hlc_timestamp').notNull().default(''),
  syncStatus: text('sync_status').notNull().default('synced'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const tableReservations = pgTable('table_reservations', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  tableId: uuid('table_id').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone'),
  partySize: smallint('party_size').notNull(),
  reservedFor: timestamp('reserved_for', { withTimezone: true }).notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(90),
  status: text('status').notNull().default('confirmed'),
  notes: text('notes'),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});


