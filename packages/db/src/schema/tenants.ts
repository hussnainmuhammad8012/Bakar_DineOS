/**
 * Tenant / Client domain schema — plan Part 2.2
 * Tables: clients, client_settings, client_feature_overrides, brands, brand_settings,
 *         outlets, outlet_operating_hours, outlet_tax_profiles,
 *         license_keys, devices, device_heartbeats, registers
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, inet, jsonb, numeric, date, bigserial, index
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

import { subscriptionStatusEnum } from './super-admin.ts';

// ─── Enums ────────────────────────────────────────────────────────────────────
export const clientStatusEnum = pgEnum('client_status', [
  'onboarding', 'active', 'suspended', 'cancelled',
]);
export const ownershipArchEnum = pgEnum('ownership_arch', [
  'A_single_owner', 'B_partnership', 'C_franchise',
]);
export const outletStatusEnum = pgEnum('outlet_status', [
  'active', 'inactive', 'suspended', 'closed',
]);
export const licenseStatusEnum = pgEnum('license_status', [
  'issued', 'activated', 'revoked', 'expired',
]);
export const deviceKindEnum = pgEnum('device_kind', [
  'pos', 'kds', 'customer_display', 'manager_tablet', 'printer_bridge',
]);

// ─── clients ──────────────────────────────────────────────────────────────────
export const clients = pgTable('clients', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  legalName: text('legal_name').notNull(),
  displayName: text('display_name').notNull(),
  ntn: text('ntn'),
  strn: text('strn'),
  cnicOfOwner: text('cnic_of_owner'),
  primaryContactName: text('primary_contact_name').notNull(),
  primaryContactPhone: text('primary_contact_phone').notNull(),
  primaryContactEmail: text('primary_contact_email').notNull(),
  billingEmail: text('billing_email').notNull(),
  ownershipArch: ownershipArchEnum('ownership_arch').notNull(),
  subscriptionPlanId: uuid('subscription_plan_id').notNull(),
  subscriptionStatus: subscriptionStatusEnum('subscription_status').notNull().default('trial'),
  subscriptionStartedAt: timestamp('subscription_started_at', { withTimezone: true }),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  customPricingPkr: numeric('custom_pricing_pkr', { precision: 14, scale: 2 }),
  maxBranchesOverride: integer('max_branches_override'),
  status: clientStatusEnum('status').notNull().default('onboarding'),
  suspendedReason: text('suspended_reason'),
  province: text('province'),
  defaultTimezone: text('default_timezone').notNull().default('Asia/Karachi'),
  defaultLocale: text('default_locale').notNull().default('en-PK'),
  notesInternal: text('notes_internal'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBySuperadmin: uuid('created_by_superadmin'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
}, (table) => {
  return {
    statusIdx: index('idx_clients_status').on(table.status),
    subStatusIdx: index('idx_clients_sub_status').on(table.subscriptionStatus),
    createdAtIdx: index('idx_clients_created_at').on(table.createdAt),
  };
});

// ─── client_settings ──────────────────────────────────────────────────────────
export const clientSettings = pgTable('client_settings', {
  clientId: uuid('client_id').primaryKey(),
  defaultGstPct: numeric('default_gst_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  defaultServiceChargePct: numeric('default_service_charge_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  roundingStrategy: text('rounding_strategy').notNull().default('nearest_1'),
  businessDayCutoverHour: smallint('business_day_cutover_hour').notNull().default(4),
  enforceShiftHourLogin: boolean('enforce_shift_hour_login').notNull().default(true),
  pinLockoutThreshold: smallint('pin_lockout_threshold').notNull().default(5),
  pinLockoutMinutes: smallint('pin_lockout_minutes').notNull().default(15),
  cashVarianceAlertThresholdPkr: numeric('cash_variance_alert_threshold_pkr', { precision: 14, scale: 2 }).notNull().default('200'),
  highVoidAlertPct: numeric('high_void_alert_pct', { precision: 5, scale: 2 }).notNull().default('5.00'),
  largeDiscountAlertThresholdPkr: numeric('large_discount_alert_threshold_pkr', { precision: 14, scale: 2 }).notNull().default('500'),
  receiptFooterText: text('receipt_footer_text'),
  receiptShowQr: boolean('receipt_show_qr').notNull().default(true),
  whatsappEnabled: boolean('whatsapp_enabled').notNull().default(false),
  loyaltyEnabled: boolean('loyalty_enabled').notNull().default(false),
  reviewsEnabled: boolean('reviews_enabled').notNull().default(false),
  fbrEnabled: boolean('fbr_enabled').notNull().default(false),
  praEnabled: boolean('pra_enabled').notNull().default(false),
  defaultKitchenRouting: text('default_kitchen_routing').notNull().default('printer'),
  rawSettings: jsonb('raw_settings').notNull().default(sql`'{}'`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── client_feature_overrides ─────────────────────────────────────────────────
export const clientFeatureOverrides = pgTable('client_feature_overrides', {
  clientId: uuid('client_id').notNull(),
  featureKey: text('feature_key').notNull(),
  isEnabled: boolean('is_enabled').notNull(),
  reason: text('reason'),
  setBy: uuid('set_by'),
  setAt: timestamp('set_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── brands ───────────────────────────────────────────────────────────────────
export const brands = pgTable('brands', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  logoUrl: text('logo_url'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── brand_settings ───────────────────────────────────────────────────────────
export const brandSettings = pgTable('brand_settings', {
  brandId: uuid('brand_id').primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  receiptTemplateId: uuid('receipt_template_id'),
  primaryColor: text('primary_color'),
  secondaryColor: text('secondary_color'),
  customCss: text('custom_css'),
  socialLinks: jsonb('social_links').notNull().default(sql`'{}'`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── outlets ──────────────────────────────────────────────────────────────────
export const outlets = pgTable('outlets', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  brandId: uuid('brand_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  addressLine1: text('address_line1').notNull(),
  addressLine2: text('address_line2'),
  city: text('city').notNull(),
  province: text('province').notNull(),
  postalCode: text('postal_code'),
  geoLat: numeric('geo_lat', { precision: 9, scale: 6 }),
  geoLng: numeric('geo_lng', { precision: 9, scale: 6 }),
  phone: text('phone'),
  ntnOverride: text('ntn_override'),
  strnOverride: text('strn_override'),
  status: outletStatusEnum('status').notNull().default('active'),
  timezone: text('timezone').notNull().default('Asia/Karachi'),
  businessDayCutoverHour: smallint('business_day_cutover_hour'),
  kitchenRouting: text('kitchen_routing'),
  fbrPosId: text('fbr_pos_id'),
  fbrEnabled: boolean('fbr_enabled'),
  provinceTaxAuthority: text('province_tax_authority'),
  openingBalanceFloatPkr: numeric('opening_balance_float_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── outlet_operating_hours ───────────────────────────────────────────────────
export const outletOperatingHours = pgTable('outlet_operating_hours', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  dayOfWeek: smallint('day_of_week').notNull(),
  opensAt: text('opens_at').notNull(),
  closesAt: text('closes_at').notNull(),
  crossesMidnight: boolean('crosses_midnight').notNull().default(false),
  isClosed: boolean('is_closed').notNull().default(false),
  effectiveFrom: date('effective_from'),
  effectiveTo: date('effective_to'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── outlet_tax_profiles ──────────────────────────────────────────────────────
export const outletTaxProfiles = pgTable('outlet_tax_profiles', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  name: text('name').notNull(),
  appliesToOrderTypes: text('applies_to_order_types').array().notNull(),
  gstPct: numeric('gst_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  serviceChargePct: numeric('service_charge_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  isDefault: boolean('is_default').notNull().default(false),
  effectiveFrom: date('effective_from').notNull().default(sql`CURRENT_DATE`),
  effectiveTo: date('effective_to'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── license_keys ─────────────────────────────────────────────────────────────
export const licenseKeys = pgTable('license_keys', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  keyValue: text('key_value').notNull().unique(),
  keySignature: text('key_signature').notNull(),
  issuedToDeviceLabel: text('issued_to_device_label'),
  issuedBySuperadmin: uuid('issued_by_superadmin'),
  issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().default(sql`now()`),
  activatedAt: timestamp('activated_at', { withTimezone: true }),
  activatedDeviceId: uuid('activated_device_id'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  status: licenseStatusEnum('status').notNull().default('issued'),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  revokedReason: text('revoked_reason'),
  revokedBySuperadmin: uuid('revoked_by_superadmin'),
});

// ─── devices ──────────────────────────────────────────────────────────────────
export const devices = pgTable('devices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  licenseKeyId: uuid('license_key_id').notNull(),
  deviceKind: deviceKindEnum('device_kind').notNull(),
  deviceLabel: text('device_label').notNull(),
  fingerprintHash: text('fingerprint_hash').notNull(),
  osName: text('os_name'),
  osVersion: text('os_version'),
  appVersion: text('app_version'),
  registeredAt: timestamp('registered_at', { withTimezone: true }).notNull().default(sql`now()`),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  lastSeenIp: inet('last_seen_ip'),
  isActive: boolean('is_active').notNull().default(true),
  deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
  deactivatedReason: text('deactivated_reason'),
});

// ─── device_heartbeats ────────────────────────────────────────────────────────
export const deviceHeartbeats = pgTable('device_heartbeats', {
  id: bigserial('id', { mode: 'number' }),
  deviceId: uuid('device_id').notNull(),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  isOnline: boolean('is_online').notNull().default(true),
  appVersion: text('app_version'),
  pendingSyncCount: integer('pending_sync_count').notNull().default(0),
  batteryPct: smallint('battery_pct'),
  networkType: text('network_type'),
  metrics: jsonb('metrics').notNull().default(sql`'{}'`),
});

// ─── registers ────────────────────────────────────────────────────────────────
export const registers = pgTable('registers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  deviceId: uuid('device_id'),
  name: text('name').notNull(),
  startingBillNumber: integer('starting_bill_number').notNull().default(1),
  currentBillNumber: integer('current_bill_number').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});


