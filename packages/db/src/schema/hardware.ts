/**
 * Hardware domain schema — plan Part 2.x (hardware)
 * Tables: thermal_printers, print_jobs, cash_drawers
 */
import {
  pgTable, uuid, text, boolean, integer, smallint,
  timestamp, jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const thermalPrinters = pgTable('thermal_printers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  deviceId: uuid('device_id'),
  name: text('name').notNull(),
  printerType: text('printer_type').notNull().default('receipt'),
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

export const printJobs = pgTable('print_jobs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  printerId: uuid('printer_id').notNull(),
  jobType: text('job_type').notNull(),
  referenceId: text('reference_id'),
  status: text('status').notNull().default('pending'),
  attempts: smallint('attempts').notNull().default(0),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});


