/**
 * Orders domain schema — plan Part 2.x (orders)
 * Tables: orders, order_items, order_item_modifiers, order_status_history,
 *         hold_orders, order_discounts, audit_logs
 */
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  integer,
  smallint,
  timestamp,
  jsonb,
  numeric,
  bigserial,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const orderTypeEnum = pgEnum("order_type", [
  "dine_in",
  "takeaway",
  "delivery",
  "advance",
  "catering",
  "hold",
  "return",
  "aggregator",
]);
export const orderStatusEnum = pgEnum("order_status", [
  "open",
  "sent_to_kitchen",
  "partially_ready",
  "ready",
  "served",
  "partially_paid",
  "paid",
  "printed",
  "voided",
  "refunded",
  "hold",
  "cancelled",
  "conflict",
]);

export const orders = pgTable("orders", {
  // ULID — offline-creatable (plan Part 2.0 convention)
  id: text("id").primaryKey(),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  businessDayId: uuid("business_day_id").notNull(),
  registerId: uuid("register_id").notNull(),
  billNumber: integer("bill_number").notNull(),
  pltNumber: text("plt_number").notNull(),
  orderType: orderTypeEnum("order_type").notNull(),
  status: orderStatusEnum("status").notNull().default("open"),
  tableId: uuid("table_id"),
  sectionId: uuid("section_id"),
  waiterUserId: uuid("waiter_user_id"),
  cashierUserId: uuid("cashier_user_id").notNull(),
  customerId: uuid("customer_id"),
  menuVersionId: uuid("menu_version_id").notNull(),
  platformPricing: text("platform_pricing").notNull().default("restaurant"),
  subtotalPkr: numeric("subtotal_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  discountPkr: numeric("discount_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  discountPct: numeric("discount_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("0"),
  gstPct: numeric("gst_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  gstPkr: numeric("gst_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  serviceChargePct: numeric("service_charge_pct", { precision: 5, scale: 2 })
    .notNull()
    .default("0"),
  serviceChargePkr: numeric("service_charge_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  totalPkr: numeric("total_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  paidPkr: numeric("paid_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  changePkr: numeric("change_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  remarks: text("remarks"),
  isLateArrival: boolean("is_late_arrival").notNull().default(false),
  clockSkewed: boolean("clock_skewed").notNull().default(false),
  deviceId: uuid("device_id").notNull(),
  hlcTimestamp: text("hlc_timestamp").notNull(),
  clientNow: timestamp("client_now", { withTimezone: true }),
  serverReceivedAt: timestamp("server_received_at", { withTimezone: true }),
  syncStatus: text("sync_status").notNull().default("pending"),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  version: integer("version").notNull().default(1),
  localOrderId: text("local_order_id"), // offline OFF-* ID for traceability (§19.2)
  editLockHolder: uuid("edit_lock_holder"),
  editLockExpires: timestamp("edit_lock_expires", { withTimezone: true }),
  cancelReason: text("cancel_reason"),
  cancelledBy: uuid("cancelled_by"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  deletedBy: uuid("deleted_by"),
  deletedReason: text("deleted_reason"),
  // Phase 8: Aggregator Integration
  aggregatorPlatform: text("aggregator_platform"),
  aggregatorOrderId: text("aggregator_order_id"),
  isPrepaid: boolean("is_prepaid").default(true),
  codAmount: numeric("cod_amount", { precision: 14, scale: 2 }).default("0"),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  orderChannel: text("order_channel"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  createdBy: uuid("created_by"),
  updatedBy: uuid("updated_by"),
}, (table) => ({
  tenantOutletIdx: index("orders_tenant_outlet_idx").on(table.tenantId, table.outletId),
  statusIdx: index("orders_status_idx").on(table.status),
  createdAtIdx: index("orders_created_at_idx").on(table.createdAt),
  businessDayIdx: index("orders_business_day_idx").on(table.businessDayId),
}));

export const orderItems = pgTable("order_items", {
  id: text("id").primaryKey(),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull(),
  menuItemId: uuid("menu_item_id").notNull(),
  variantId: uuid("variant_id"),
  name: text("name").notNull(),
  qty: numeric("qty", { precision: 8, scale: 3 }).notNull(),
  unitPricePkr: numeric("unit_price_pkr", {
    precision: 14,
    scale: 2,
  }).notNull(),
  discountPkr: numeric("discount_pkr", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  lineTotalPkr: numeric("line_total_pkr", {
    precision: 14,
    scale: 2,
  }).notNull(),
  kitchenStatus: text("kitchen_status").notNull().default("pending"),
  kitchenStationId: uuid("kitchen_station_id"),
  specialInstructions: text("special_instructions"),
  sentToKitchenAt: timestamp("sent_to_kitchen_at", { withTimezone: true }),
  readyAt: timestamp("ready_at", { withTimezone: true }),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidedBy: uuid("voided_by"),
  voidReason: text("void_reason"),
  hlcTimestamp: text("hlc_timestamp").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
}, (table) => ({
  tenantOrderIdx: index("order_items_tenant_order_idx").on(table.tenantId, table.orderId),
  menuItemIdx: index("order_items_menu_item_idx").on(table.menuItemId),
}));

export const orderItemModifiers = pgTable("order_item_modifiers", {
  id: text("id").primaryKey(),
  tenantId: uuid("tenant_id").notNull(),
  orderItemId: text("order_item_id").notNull(),
  modifierId: uuid("modifier_id").notNull(),
  name: text("name").notNull(),
  qty: numeric("qty", { precision: 8, scale: 3 }).notNull().default("1"),
  unitPricePkr: numeric("unit_price_pkr", {
    precision: 14,
    scale: 2,
  }).notNull(),
});

export const orderStatusHistory = pgTable("order_status_history", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  orderId: text("order_id").notNull(),
  fromStatus: orderStatusEnum("from_status"),
  toStatus: orderStatusEnum("to_status").notNull(),
  changedBy: uuid("changed_by"),
  reason: text("reason"),
  occurredAt: timestamp("occurred_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  hlcTimestamp: text("hlc_timestamp").notNull(),
});

export const holdOrders = pgTable("hold_orders", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull().unique(),
  heldBy: uuid("held_by").notNull(),
  heldAt: timestamp("held_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  releasedBy: uuid("released_by"),
  note: text("note"),
});

export const orderDiscounts = pgTable("order_discounts", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  orderId: text("order_id").notNull(),
  discountType: text("discount_type").notNull(),
  discountPct: numeric("discount_pct", { precision: 5, scale: 2 }),
  discountPkr: numeric("discount_pkr", { precision: 14, scale: 2 }),
  promoCode: text("promo_code"),
  approvedBy: uuid("approved_by"),
  pinOverrideId: uuid("pin_override_id"),
  appliedAt: timestamp("applied_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  appliedBy: uuid("applied_by").notNull(),
});

// Tenant-scoped immutable audit log (plan Part 13.3)
export const auditLogs = pgTable("audit_logs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  tenantId: uuid("tenant_id").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  actorType: text("actor_type").notNull(),
  actorId: uuid("actor_id"),
  outletId: uuid("outlet_id"),
  module: text("module").notNull(),
  action: text("action").notNull(),
  resourceType: text("resource_type"),
  resourceId: text("resource_id"),
  beforeState: jsonb("before_state"),
  afterState: jsonb("after_state"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  deviceId: uuid("device_id"),
  requestId: uuid("request_id"),
  pinOverrideId: uuid("pin_override_id"),
  /** Optional previous hash for future hash-chain integrity (TRANSFORMATION_PLAN Phase 1). */
  hashPrev: text("hash_prev"),
  metadata: jsonb("metadata")
    .notNull()
    .default(sql`'{}'`),
}, (table) => ({
  tenantModuleActionIdx: index("audit_logs_tenant_module_action_idx").on(table.tenantId, table.module, table.action),
  occurredAtIdx: index("audit_logs_occurred_at_idx").on(table.occurredAt),
  resourceIdx: index("audit_logs_resource_idx").on(table.resourceType, table.resourceId),
}));
