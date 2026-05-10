/**
 * Menu domain schema — plan Part 2.x (menu)
 * Tables: menu_departments, menu_categories, menu_items, item_variants,
 *         modifier_groups, modifiers, item_modifier_groups,
 *         product_platform_prices, combo_meals, combo_items,
 *         outlet_menu_overrides, item_availability_toggles,
 *         pricing_schedules, menu_versions
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, numeric, date,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const menuVersionStatusEnum = pgEnum('menu_version_status', [
  'draft', 'published',
]);

export const menuItemStatusEnum = pgEnum('menu_item_status', [
  'active', 'inactive', '86d',
]);

export const menuDepartments = pgTable('menu_departments', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const menuCategories = pgTable('menu_categories', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  departmentId: uuid('department_id'),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  description: text('description'),
  imageUrl: text('image_url'),
  colorHex: text('color_hex'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  categoryId: uuid('category_id').notNull(),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  description: text('description'),
  imageUrl: text('image_url'),
  sku: text('sku'),
  barcode: text('barcode'),
  basePricePkr: numeric('base_price_pkr', { precision: 14, scale: 2 }).notNull(),
  costPricePkr: numeric('cost_price_pkr', { precision: 14, scale: 2 }),
  status: menuItemStatusEnum('status').notNull().default('active'),
  isAvailable: boolean('is_available').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  hasVariants: boolean('has_variants').notNull().default(false),
  trackInventory: boolean('track_inventory').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  taxCategoryId: uuid('tax_category_id'),
  kitchenStationId: uuid('kitchen_station_id'),
  prepTimeMinutes: smallint('prep_time_minutes'),
  tags: text('tags').array().notNull().default(sql`'{}'`),
  metadata: jsonb('metadata').notNull().default(sql`'{}'`),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  deletedBy: uuid('deleted_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const itemVariants = pgTable('item_variants', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  sku: text('sku'),
  pricePkr: numeric('price_pkr', { precision: 14, scale: 2 }).notNull(),
  costPricePkr: numeric('cost_price_pkr', { precision: 14, scale: 2 }),
  isAvailable: boolean('is_available').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const modifierGroups = pgTable('modifier_groups', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  isRequired: boolean('is_required').notNull().default(false),
  minSelections: smallint('min_selections').notNull().default(0),
  maxSelections: smallint('max_selections').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const modifiers = pgTable('modifiers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  groupId: uuid('group_id').notNull(),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  pricePkr: numeric('price_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  isAvailable: boolean('is_available').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const itemModifierGroups = pgTable('item_modifier_groups', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  modifierGroupId: uuid('modifier_group_id').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const productPlatformPrices = pgTable('product_platform_prices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
  platform: text('platform').notNull(),
  pricePkr: numeric('price_pkr', { precision: 14, scale: 2 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const comboMeals = pgTable('combo_meals', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  nameUr: text('name_ur'),
  description: text('description'),
  imageUrl: text('image_url'),
  pricePkr: numeric('price_pkr', { precision: 14, scale: 2 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const comboItems = pgTable('combo_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  comboId: uuid('combo_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
  qty: numeric('qty', { precision: 8, scale: 3 }).notNull().default('1'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const outletMenuOverrides = pgTable('outlet_menu_overrides', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
  overridePricePkr: numeric('override_price_pkr', { precision: 14, scale: 2 }),
  isAvailable: boolean('is_available'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const itemAvailabilityToggles = pgTable('item_availability_toggles', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  menuItemId: uuid('menu_item_id').notNull(),
  variantId: uuid('variant_id'),
  isAvailable: boolean('is_available').notNull().default(false),
  reason: text('reason'),
  toggledBy: uuid('toggled_by'),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  toggledAt: timestamp('toggled_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const menuVersions = pgTable('menu_versions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  brandId: uuid('brand_id'),
  versionNumber: integer('version_number').notNull(),
  label: text('label'),
  status: menuVersionStatusEnum('status').notNull().default('draft'),
  snapshotJson: jsonb('snapshot_json').notNull(),
  snapshotHash: text('snapshot_hash'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  publishedBy: uuid('published_by'),
  isActive: boolean('is_active').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const pricingSchedules = pgTable('pricing_schedules', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id'),
  name: text('name').notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  daysOfWeek: smallint('days_of_week').array(),
  startTime: text('start_time'),
  endTime: text('end_time'),
  discountPct: numeric('discount_pct', { precision: 5, scale: 2 }),
  overrides: jsonb('overrides').notNull().default(sql`'[]'`),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


