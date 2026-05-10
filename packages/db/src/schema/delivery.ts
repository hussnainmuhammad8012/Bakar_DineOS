/**
 * Delivery domain schema — plan Part 2.x (delivery)
 * Tables: delivery_zones, riders, dispatchers, delivery_orders,
 *         third_party_platform_configs, third_party_item_mappings,
 *         third_party_webhook_logs, rider_cod_reconciliations
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, numeric,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const deliveryStatusEnum = pgEnum('delivery_status', [
  'pending','assigned','accepted_by_rider','picked_up','en_route','delivered','failed','cancelled',
]);
export const thirdPartyPlatformEnum = pgEnum('third_party_platform', [
  'own_fleet','foodpanda','careem','cheetay','other',
]);

export const deliveryZones = pgTable('delivery_zones', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  name: text('name').notNull(),
  polygonGeojson: jsonb('polygon_geojson').notNull(),
  baseFeePkr: numeric('base_fee_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  perKmFeePkr: numeric('per_km_fee_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  estimatedMinutes: integer('estimated_minutes'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const riders = pgTable('riders', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  userId: uuid('user_id'),
  displayName: text('display_name').notNull(),
  cnic: text('cnic'),
  phone: text('phone').notNull(),
  vehiclePlate: text('vehicle_plate'),
  isActive: boolean('is_active').notNull().default(true),
  isBlocked: boolean('is_blocked').notNull().default(false),
  blockReason: text('block_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const dispatchers = pgTable('dispatchers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  userId: uuid('user_id').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const deliveryOrders = pgTable('delivery_orders', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  orderId: text('order_id').notNull(),
  platform: thirdPartyPlatformEnum('platform').notNull().default('own_fleet'),
  externalOrderId: text('external_order_id'),
  externalRefNo: text('external_ref_no'),
  riderId: uuid('rider_id'),
  dispatcherId: uuid('dispatcher_id'),
  zoneId: uuid('zone_id'),
  status: deliveryStatusEnum('status').notNull().default('pending'),
  customerName: text('customer_name'),
  customerPhone: text('customer_phone'),
  deliveryAddress: text('delivery_address'),
  geoLat: numeric('geo_lat', { precision: 9, scale: 6 }),
  geoLng: numeric('geo_lng', { precision: 9, scale: 6 }),
  feePkr: numeric('fee_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  codPkr: numeric('cod_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  commissionPct: numeric('commission_pct', { precision: 5, scale: 2 }),
  commissionPkr: numeric('commission_pkr', { precision: 14, scale: 2 }),
  assignedAt: timestamp('assigned_at', { withTimezone: true }),
  pickedUpAt: timestamp('picked_up_at', { withTimezone: true }),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  cancelReason: text('cancel_reason'),
  proofSignatureUrl: text('proof_signature_url'),
  proofPhotoUrl: text('proof_photo_url'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const thirdPartyPlatformConfigs = pgTable('third_party_platform_configs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  platform: thirdPartyPlatformEnum('platform').notNull(),
  externalOutletId: text('external_outlet_id').notNull(),
  isEnabled: boolean('is_enabled').notNull().default(false),
  autoAccept: boolean('auto_accept').notNull().default(false),
  defaultPrepMinutes: integer('default_prep_minutes').notNull().default(20),
  commissionPct: numeric('commission_pct', { precision: 5, scale: 2 }),
  encryptedApiKey: text('encrypted_api_key'),
  encryptedApiSecret: text('encrypted_api_secret'),
  encryptedWebhookSecret: text('encrypted_webhook_secret'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const thirdPartyItemMappings = pgTable('third_party_item_mappings', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  platform: thirdPartyPlatformEnum('platform').notNull(),
  externalItemId: text('external_item_id').notNull(),
  externalVariantId: text('external_variant_id'),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
});

export const thirdPartyWebhookLogs = pgTable('third_party_webhook_logs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id'),
  outletId: uuid('outlet_id'),
  platform: thirdPartyPlatformEnum('platform').notNull(),
  event: text('event').notNull(),
  signatureValid: boolean('signature_valid').notNull(),
  externalOrderId: text('external_order_id'),
  httpStatusReturned: smallint('http_status_returned'),
  payload: jsonb('payload').notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull().default(sql`now()`),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  error: text('error'),
});

export const riderCodReconciliations = pgTable('rider_cod_reconciliations', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  businessDayId: uuid('business_day_id').notNull(),
  riderId: uuid('rider_id').notNull(),
  expectedCashPkr: numeric('expected_cash_pkr', { precision: 14, scale: 2 }).notNull(),
  countedCashPkr: numeric('counted_cash_pkr', { precision: 14, scale: 2 }).notNull(),
  variancePkr: numeric('variance_pkr', { precision: 14, scale: 2 }).notNull(),
  varianceReason: text('variance_reason'),
  reconciledBy: uuid('reconciled_by'),
  reconciledAt: timestamp('reconciled_at', { withTimezone: true }).notNull().default(sql`now()`),
  status: text('status').notNull().default('pending'),
});


