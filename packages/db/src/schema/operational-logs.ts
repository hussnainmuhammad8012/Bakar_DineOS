/**
 * Operational Logs & Missing Schema — MISSING_FEATURES_REGISTER §8
 * Tables: elevation_tokens, edit_locks, eod_blockers, item_86_events,
 *         void_logs, cancel_logs, refund_logs, reprint_logs
 */
import {
  pgTable, pgEnum, uuid, text, boolean, integer,
  timestamp, jsonb, numeric,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─── 1. Elevation Tokens (§4.7 manager PIN override) ─────────────────────────
export const elevationTokenScopeEnum = pgEnum("elevation_token_scope", [
  "discount", "refund", "void", "cancel", "pay_in", "pay_out", "float_drop",
  "no_sale", "item_remove", "price_override", "day_reopen", "transfer_approve",
]);

export const elevationTokens = pgTable("elevation_tokens", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  issuerId: uuid("issuer_id").notNull(), // manager who issued
  terminalId: uuid("terminal_id").notNull(),
  sessionId: uuid("session_id").notNull(),
  scope: elevationTokenScopeEnum("scope").notNull(),
  ttlSeconds: integer("ttl_seconds").notNull().default(300),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().default(sql`now()`),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  consumedForAction: text("consumed_for_action"),
  isRevoked: boolean("is_revoked").notNull().default(false),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedReason: text("revoked_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 2. Edit Locks (§12.9 concurrent order editing) ──────────────────────────
export const editLocks = pgTable("edit_locks", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  orderId: text("order_id").notNull().unique(),
  holderUserId: uuid("holder_user_id").notNull(),
  holderTerminalId: uuid("holder_terminal_id").notNull(),
  holderName: text("holder_name"),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().default(sql`now()`),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  takeoverRequestedBy: uuid("takeover_requested_by"),
  takeoverRequestedAt: timestamp("takeover_requested_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 3. EOD Blockers (§20.2 prerequisite check) ────────────────────────────
export const eodBlockerTypeEnum = pgEnum("eod_blocker_type", [
  "open_shift", "aggregator_orders_pending", "unreconciled_payments",
  "cash_variance_unresolved", "unsubmitted_stock_count", "manager_override_required",
]);

export const eodBlockers = pgTable("eod_blockers", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  reportId: uuid("report_id"),
  blockerType: eodBlockerTypeEnum("blocker_type").notNull(),
  description: text("description").notNull(),
  isResolved: boolean("is_resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolvedBy: uuid("resolved_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 4. Void Logs (§12A.1 pre-kitchen removal) ───────────────────────────────
export const voidLogs = pgTable("void_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  itemsJson: jsonb("items_json").notNull().default(sql`'[]'`),
  reason: text("reason").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 6. Cancel Logs (§12A.2 post-kitchen termination) ───────────────────────
export const cancelLogs = pgTable("cancel_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  approverId: uuid("approver_id"),
  perItemStatusJson: jsonb("per_item_status_json").notNull().default(sql`'[]'`),
  stockReversalJson: jsonb("stock_reversal_json").notNull().default(sql`'[]'`),
  reason: text("reason").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 7. Refund Logs (§12.13 post-payment refund) ─────────────────────────────
export const refundLogs = pgTable("refund_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  approverIds: jsonb("approver_ids").notNull().default(sql`'[]'`),
  originalTenderJson: jsonb("original_tender_json").notNull().default(sql`'{}'`),
  refundTenderJson: jsonb("refund_tender_json").notNull().default(sql`'{}'`),
  amountPkr: numeric("amount_pkr", { precision: 14, scale: 2 }).notNull(),
  reasonCode: text("reason_code").notNull(),
  auditorFlag: boolean("auditor_flag").notNull().default(false),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 8. Reprint Logs (§20.5 receipt reprint audit) ───────────────────────────
export const reprintLogs = pgTable("reprint_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  orderId: text("order_id").notNull(),
  actorId: uuid("actor_id").notNull(),
  terminalId: uuid("terminal_id").notNull(),
  reprintType: text("reprint_type").notNull().default("duplicate"), // 'duplicate' | 'refund' | 'customer_copy'
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().default(sql`now()`),
});

// ─── 9. GRN Records (§7.12 WAC snapshot at goods receipt) ────────────────────
export const grnRecords = pgTable("grn_records", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid("tenant_id").notNull(),
  outletId: uuid("outlet_id").notNull(),
  purchaseOrderId: uuid("purchase_order_id").notNull(),
  inventoryItemId: uuid("inventory_item_id").notNull(),
  receivedQty: numeric("received_qty", { precision: 14, scale: 4 }).notNull(),
  wacAtGrn: numeric("wac_at_grn", { precision: 14, scale: 4 }).notNull(),
  unitCostPkr: numeric("unit_cost_pkr", { precision: 14, scale: 4 }).notNull(),
  receivedBy: uuid("received_by").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().default(sql`now()`),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
});
