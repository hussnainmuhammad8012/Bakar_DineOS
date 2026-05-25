/**
 * Inventory domain schema — plan Part 2.x (inventory)
 * Tables: inventory_items, inventory_batches, inventory_movements,
 *         recipes, recipe_ingredients, suppliers, supplier_stalls,
 *         purchase_orders, purchase_order_items, vendor_payments,
 *         stock_issues, stock_returns, stock_adjustments, waste_logs
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, numeric, date,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const inventoryUnitEnum = pgEnum('inventory_unit', [
  'kg','g','l','ml','pcs','dozen','box','bag','bottle',
]);
export const purchaseOrderStatusEnum = pgEnum('purchase_order_status', [
  'draft','sent','partially_received','received','cancelled',
]);

/** Per-outlet stock balance and assignment (authoritative on-hand qty). */
export const inventoryItemOutlets = pgTable('inventory_item_outlets', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  currentStock: numeric('current_stock', { precision: 14, scale: 4 }).notNull().default('0'),
  reorderPoint: numeric('reorder_point', { precision: 14, scale: 4 }).notNull().default('0'),
  reorderQty: numeric('reorder_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  wavgCostPerBaseUnit: numeric('wavg_cost_per_base_unit', { precision: 14, scale: 4 }).notNull().default('0'),
  assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().default(sql`now()`),
  assignedBy: uuid('assigned_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const wasteCategoryEnum = pgEnum('waste_category', ['damage', 'waste', 'spoilage', 'other']);

export const inventoryItems = pgTable('inventory_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id'),
  sku: text('sku'),
  name: text('name'), // Keep for backward compat
  display_name: text('display_name').notNull(),
  kind: text('kind').notNull().default('raw'),
  base_unit: inventoryUnitEnum('base_unit').notNull().default('kg'),
  stocking_unit: inventoryUnitEnum('stocking_unit').notNull().default('kg'),
  conversion_to_base: numeric('conversion_to_base', { precision: 14, scale: 4 }).notNull().default('1'),
  currentStock: numeric('current_stock', { precision: 14, scale: 4 }).notNull().default('0'),
  reorderPoint: numeric('reorder_point', { precision: 14, scale: 4 }).notNull().default('0'),
  reorderQty: numeric('reorder_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  wavg_cost_per_base_unit: numeric('wavg_cost_per_base_unit', { precision: 14, scale: 4 }).notNull().default('0'),
  valuationMethod: text('valuation_method').notNull().default('wac'),
  custom_conversions: jsonb('custom_conversions').notNull().default(sql`'{}'`),
  supplierId: uuid('supplier_id'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const inventoryBatches = pgTable('inventory_batches', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  batchNumber: text('batch_number'),
  receivedQty: numeric('received_qty', { precision: 14, scale: 4 }).notNull(),
  remainingQty: numeric('remaining_qty', { precision: 14, scale: 4 }).notNull(),
  costPerUnit: numeric('cost_per_unit', { precision: 14, scale: 4 }).notNull(),
  expiresAt: date('expires_at'),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull().default(sql`now()`),
  purchaseOrderId: uuid('purchase_order_id'),
});

export const locationTypeEnum = pgEnum('location_type', ['branch', 'in_transit']);

export const inventoryMovements = pgTable('inventory_movements', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  movement_type: text('movement_type').notNull(),
  direction: text('direction'),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  cost_at_movement: numeric('cost_at_movement', { precision: 14, scale: 4 }),
  wacSnapshot: numeric('wac_snapshot', { precision: 14, scale: 4 }),
  reason: text('reason'),
  performedBy: uuid('performed_by'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  locationType: locationTypeEnum('location_type').notNull().default('branch'),
  transferId: uuid('transfer_id'),
});

export const recipes = pgTable('recipes', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  menuItemId: uuid('menu_item_id'),
  variantId: uuid('variant_id'),
  name: text('name').notNull(),
  yieldQty: numeric('yield_qty', { precision: 10, scale: 4 }).notNull().default('1'),
  yieldUnit: text('yield_unit').notNull().default('pcs'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const recipeIngredients = pgTable('recipe_ingredients', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  recipeId: uuid('recipe_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  qty: numeric('qty', { precision: 14, scale: 6 }).notNull(),
  unit: text('unit').notNull(),
  wasteFactorPct: numeric('waste_factor_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const suppliers = pgTable('suppliers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  ntn: text('ntn'),
  paymentTermsDays: smallint('payment_terms_days').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const supplierStalls = pgTable('supplier_stalls', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  supplierId: uuid('supplier_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  unitPricePkr: numeric('unit_price_pkr', { precision: 14, scale: 4 }).notNull(),
  minOrderQty: numeric('min_order_qty', { precision: 14, scale: 4 }),
  leadTimeDays: smallint('lead_time_days'),
  isPreferred: boolean('is_preferred').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const purchaseOrders = pgTable('purchase_orders', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  supplierId: uuid('supplier_id').notNull(),
  poNumber: text('po_number').notNull(),
  status: purchaseOrderStatusEnum('status').notNull().default('draft'),
  expectedDeliveryDate: date('expected_delivery_date'),
  totalPkr: numeric('total_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  notes: text('notes'),
  createdBy: uuid('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const purchaseOrderItems = pgTable('purchase_order_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  purchaseOrderId: uuid('purchase_order_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  orderedQty: numeric('ordered_qty', { precision: 14, scale: 4 }).notNull(),
  receivedQty: numeric('received_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  unitPricePkr: numeric('unit_price_pkr', { precision: 14, scale: 4 }).notNull(),
  totalPkr: numeric('total_pkr', { precision: 14, scale: 2 }).notNull(),
});

export const vendorPayments = pgTable('vendor_payments', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  supplierId: uuid('supplier_id').notNull(),
  purchaseOrderId: uuid('purchase_order_id'),
  amountPkr: numeric('amount_pkr', { precision: 14, scale: 2 }).notNull(),
  paymentMethod: text('payment_method').notNull(),
  referenceNumber: text('reference_number'),
  paidBy: uuid('paid_by').notNull(),
  paidAt: timestamp('paid_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const stockAdjustments = pgTable('stock_adjustments', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  adjustmentQty: numeric('adjustment_qty', { precision: 14, scale: 4 }).notNull(),
  reason: text('reason').notNull(),
  adjustedBy: uuid('adjusted_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const wasteLogs = pgTable('waste_logs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  costPkr: numeric('cost_pkr', { precision: 14, scale: 2 }),
  category: wasteCategoryEnum('category').notNull().default('waste'),
  reason: text('reason').notNull(),
  movementId: uuid('movement_id'),
  recordedBy: uuid('recorded_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const stockIssues = pgTable('stock_issues', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  issueNumber: text('issue_number').notNull(),
  issuedTo: text('issued_to').notNull(), // department or station name
  status: text('status').notNull().default('issued'), // 'issued' | 'returned' | 'partial'
  notes: text('notes'),
  issuedBy: uuid('issued_by').notNull(),
  issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const stockIssueItems = pgTable('stock_issue_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  stockIssueId: uuid('stock_issue_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  issuedQty: numeric('issued_qty', { precision: 14, scale: 4 }).notNull(),
  returnedQty: numeric('returned_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  unitCostPkr: numeric('unit_cost_pkr', { precision: 14, scale: 4 }),
});

export const stockReturns = pgTable('stock_returns', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  supplierId: uuid('supplier_id'),
  returnNumber: text('return_number').notNull(),
  purchaseOrderId: uuid('purchase_order_id'),
  reason: text('reason').notNull(),
  totalPkr: numeric('total_pkr', { precision: 14, scale: 2 }).notNull().default('0'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'completed'
  returnedBy: uuid('returned_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const stockReturnItems = pgTable('stock_return_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  stockReturnId: uuid('stock_return_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  unitCostPkr: numeric('unit_cost_pkr', { precision: 14, scale: 4 }),
  reason: text('reason'),
});

export const rawMaterialSales = pgTable('raw_material_sales', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  inventoryItemId: uuid('inventory_item_id').notNull(),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  unitPricePkr: numeric('unit_price_pkr', { precision: 14, scale: 4 }).notNull(),
  totalPkr: numeric('total_pkr', { precision: 14, scale: 2 }).notNull(),
  buyerName: text('buyer_name'),
  buyerPhone: text('buyer_phone'),
  paymentMethod: text('payment_method').notNull().default('cash'),
  soldBy: uuid('sold_by').notNull(),
  soldAt: timestamp('sold_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


