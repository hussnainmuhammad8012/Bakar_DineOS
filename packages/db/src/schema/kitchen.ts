/**
 * Kitchen domain schema — plan Part 2.x (kitchen)
 * Tables: kitchen_stations, kitchen_printers, kitchen_tickets, kitchen_ticket_items
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const kitchenTicketStatusEnum = pgEnum('kitchen_ticket_status', [
  'pending', 'in_progress', 'ready', 'bumped', 'recalled',
]);

export const kitchenStations = pgTable('kitchen_stations', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  name: text('name').notNull(),
  colorHex: text('color_hex'),
  targetPrepMinutes: smallint('target_prep_minutes').notNull().default(10),
  routingRules: jsonb('routing_rules').notNull().default(sql`'[]'`),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const kitchenPrinters = pgTable('kitchen_printers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  stationId: uuid('station_id'),
  name: text('name').notNull(),
  connectionType: text('connection_type').notNull().default('network'),
  ipAddress: text('ip_address'),
  port: integer('port').notNull().default(9100),
  usbVendorId: text('usb_vendor_id'),
  usbProductId: text('usb_product_id'),
  driverKey: text('driver_key').notNull().default('generic_escpos'),
  paperWidthMm: smallint('paper_width_mm').notNull().default(80),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const kitchenTickets = pgTable('kitchen_tickets', {
  id: text('id').primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull(),
  stationId: uuid('station_id'),
  status: kitchenTicketStatusEnum('status').notNull().default('pending'),
  orderType: text('order_type').notNull(),
  tableLabel: text('table_label'),
  billNumber: integer('bill_number').notNull(),
  waiterName: text('waiter_name'),
  remarks: text('remarks'),
  sentAt: timestamp('sent_at', { withTimezone: true }).notNull().default(sql`now()`),
  startedAt: timestamp('started_at', { withTimezone: true }),
  readyAt: timestamp('ready_at', { withTimezone: true }),
  bumpedAt: timestamp('bumped_at', { withTimezone: true }),
  bumpedBy: uuid('bumped_by'),
  targetReadyAt: timestamp('target_ready_at', { withTimezone: true }),
  slaBreached: boolean('sla_breached').notNull().default(false),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('pending'),
});

export const kitchenTicketItems = pgTable('kitchen_ticket_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  ticketId: text('ticket_id').notNull(),
  orderItemId: text('order_item_id').notNull(),
  name: text('name').notNull(),
  qty: text('qty').notNull(),
  modifiersSummary: text('modifiers_summary'),
  specialInstructions: text('special_instructions'),
  status: text('status').notNull().default('pending'),
  doneAt: timestamp('done_at', { withTimezone: true }),
  doneBy: uuid('done_by'),
});


