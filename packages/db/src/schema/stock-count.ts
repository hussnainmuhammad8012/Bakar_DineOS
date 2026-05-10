import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  numeric,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const stockCountStatusEnum = pgEnum("stock_count_status", [
  "open",
  "submitted",
  "reviewed",
  "approved",
]);

export const stockCounts = pgTable("stock_counts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  status: stockCountStatusEnum("status").notNull().default("open"),
  countedBy: uuid("counted_by").notNull(),
  reviewedBy: uuid("reviewed_by"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
});

export const stockCountLines = pgTable("stock_count_lines", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  stockCountId: uuid("stock_count_id").notNull(),
  inventoryItemId: uuid("inventory_item_id").notNull(),
  countedQty: numeric("counted_qty", { precision: 14, scale: 4 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

export const stockCountVariances = pgTable("stock_count_variances", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  stockCountId: uuid("stock_count_id").notNull(),
  inventoryItemId: uuid("inventory_item_id").notNull(),
  systemQty: numeric("system_qty", { precision: 14, scale: 4 }).notNull(),
  countedQty: numeric("counted_qty", { precision: 14, scale: 4 }).notNull(),
  varianceQty: numeric("variance_qty", { precision: 14, scale: 4 }).notNull(),
  varianceCostPkr: numeric("variance_cost_pkr", { precision: 14, scale: 2 }).notNull(),
  adjustmentId: uuid("adjustment_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});
