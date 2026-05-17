/**
 * packages/auth/src/audit.ts
 *
 * Part 13.3 — Audit System
 *
 * Provides a typed, tenant-scoped audit logger that writes to the
 * immutable audit_logs partitioned table. INSERT-only by design.
 *
 * Sensitive actions (plan 13.3):
 *   order:void, order:refund, order:discount_override, order:price_override,
 *   payment:void, menu:price_change, user:create, user:update, user:delete,
 *   cash_drawer:open, cash_book:adjustment, expense:create, inventory:adjustment,
 *   compliance:credentials_change, feature_flag:override, auth:login, auth:login_failed, etc.
 *
 * B-015:
 *   writeAuditLog now accepts EITHER a pg.Pool OR a Drizzle db instance
 *   (the object returned by withTenant). This removes the requirement to
 *   obtain a bare Pool inside route handlers and ensures audit entries are
 *   written in the same transaction when a Drizzle db is passed.
 */
import type { Pool } from "pg";

/**
 * Minimal interface that both the Drizzle db returned by withTenant and a
 * thin wrapper around pg.Pool satisfy. We only need the execute(sql) path.
 *
 * The `sql` tag from drizzle-orm/node-postgres returns an object that has
 * a toSQL() method; the drizzle db.execute() call accepts it directly.
 * For the pg.Pool path we use pool.query() instead.
 */
export type DrizzleDb = {
  execute(query: any): Promise<any>;
};

export interface AuditEntry {
  tenant_id: string;
  actor_type: "user" | "device" | "system" | "superadmin" | "third_party";
  actor_id?: string | undefined;
  outlet_id?: string | undefined;
  module: string;
  action: string;
  resource_type?: string | undefined;
  resource_id?: string | undefined;
  before_state?: Record<string, unknown> | undefined;
  after_state?: Record<string, unknown> | undefined;
  ip_address?: string | undefined;
  user_agent?: string | undefined;
  device_id?: string | undefined;
  request_id?: string | undefined;
  pin_override_id?: string | undefined;
  /** Previous row hash for tamper-evident chain (nullable until worker backfills). */
  hash_prev?: string | null | undefined;
  metadata?: Record<string, unknown> | undefined;
}

/**
 * List of all sensitive actions that MUST always be audited.
 * Any attempt to perform these without an audit entry is a compliance violation.
 */
export const SENSITIVE_ACTIONS = new Set([
  "order:void",
  "order:refund",
  "order:discount_override",
  "order:price_override",
  "order:tax_override",
  "payment:void",
  "menu:price_change",
  "user:create",
  "user:update",
  "user:delete",
  "user:block",
  "user:unblock",
  "user:reset_pin",
  "user:permission_override",
  "cash_drawer:open",
  "cash_book:adjustment",
  "expense:create",
  "expense:update",
  "inventory:adjustment",
  "inventory:waste",
  "stock_transfer",
  "recipe_change",
  "compliance:credentials_change",
  "compliance:enable",
  "compliance:disable",
  "compliance:abandon_invoice",
  "feature_flag:override",
  "client:create",
  "client:suspend",
  "client:cancel",
  "pin_override",
  "auth:login",
  "auth:login_failed",
  "auth:logout",
  "auth:locked",
  "auth:shift_override",
  "self_approval_blocked",
  "manager_override_token_issued",
  // Phase 7 — missing audit event types
  "order:voided",
  "order:cancelled",
  "order:refunded",
  "order:refunded.cross_tender",
  "cash:payin",
  "cash:payout",
  "cash:float_drop",
  "cash:no_sale",
  "item:86_triggered",
  "item:86_reverted",
  "elevation_token.issued",
  "elevation_token.consumed",
  "self_approval_blocked",
  "stock:transfer_dispatched",
  "stock:transfer_received",
  "stock:transfer_disputed",
  "eod:initiated",
  "eod:signed_off",
  "eod:reopened",
  "receipt:reprinted",
  "aggregator:order_ingested",
  "sync:conflict_resolved",
  "menu:version:apply",
  "menu:override:create",
  "menu:override:delete",
  "menu:version:publish",
  "menu:version:push",
  "menu:version:rollback",
  "stock:transfer_draft_created",
  "stock:receipt",
  "cash:blind_close",
  "user:update_login_restrictions",
  "role:update",
]);

/**
 * Write an audit log entry. Always INSERT, never UPDATE/DELETE.
 * This function is safe to call from any context (API handler, worker, etc.).
 *
 * Overload 1: pass a pg.Pool (worker / background tasks — runs outside of
 *             the request transaction).
 * Overload 2: pass a Drizzle db instance obtained from withTenant() (API
 *             handlers — the INSERT participates in the open transaction so
 *             a rollback also removes the audit row, keeping them in sync).
 */
export async function writeAuditLog(
  pool: Pool,
  entry: AuditEntry,
): Promise<void>;
export async function writeAuditLog(
  db: DrizzleDb,
  entry: AuditEntry,
): Promise<void>;
export async function writeAuditLog(
  poolOrDb: Pool | DrizzleDb,
  entry: AuditEntry,
): Promise<void> {
  // Discriminate: pg.Pool exposes a `query` method; Drizzle db exposes `execute`.
  if ("query" in poolOrDb && typeof (poolOrDb as Pool).query === "function") {
    // ── pg.Pool path ──────────────────────────────────────────────────────────
    const pool = poolOrDb as Pool;
    await pool.query(
      `
      INSERT INTO audit_logs (
        tenant_id, actor_type, actor_id, outlet_id, module, action,
        resource_type, resource_id, before_state, after_state,
        ip_address, user_agent, device_id, request_id, pin_override_id, hash_prev, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
    `,
      [
        entry.tenant_id,
        entry.actor_type,
        entry.actor_id ?? null,
        entry.outlet_id ?? null,
        entry.module,
        entry.action,
        entry.resource_type ?? null,
        entry.resource_id ?? null,
        entry.before_state ? JSON.stringify(entry.before_state) : null,
        entry.after_state ? JSON.stringify(entry.after_state) : null,
        entry.ip_address ?? null,
        entry.user_agent ?? null,
        entry.device_id ?? null,
        entry.request_id ?? null,
        entry.pin_override_id ?? null,
        entry.hash_prev ?? null,
        JSON.stringify(entry.metadata ?? {}),
      ],
    );
  } else {
    // ── Drizzle db path ───────────────────────────────────────────────────────
    // We build raw SQL with tagged-template parameters because the Drizzle db
    // obtained inside withTenant() shares the open pg.Client connection and
    // therefore participates in the same transaction.
    //
    // We deliberately use a raw parameterised query string here so that we
    // don't need to import drizzle-orm/sql inside this auth package (which
    // would create a circular dependency with @pos/db).
    const db = poolOrDb as DrizzleDb;
    // Build a lightweight sql-tagged object that drizzle execute() accepts.
    // Drizzle's sql`` tag produces { toSQL() => { sql, params } }; we replicate
    // that shape manually to avoid importing drizzle-orm here.
    const queryObj = {
      getSQL() {
        return this;
      },
      toQuery() {
        return {
          sql: `
            INSERT INTO audit_logs (
              tenant_id, actor_type, actor_id, outlet_id, module, action,
              resource_type, resource_id, before_state, after_state,
              ip_address, user_agent, device_id, request_id, pin_override_id, hash_prev, metadata
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
          `,
          params: [
            entry.tenant_id,
            entry.actor_type,
            entry.actor_id ?? null,
            entry.outlet_id ?? null,
            entry.module,
            entry.action,
            entry.resource_type ?? null,
            entry.resource_id ?? null,
            entry.before_state ? JSON.stringify(entry.before_state) : null,
            entry.after_state ? JSON.stringify(entry.after_state) : null,
            entry.ip_address ?? null,
            entry.user_agent ?? null,
            entry.device_id ?? null,
            (entry.request_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.request_id)) ? entry.request_id : null,
            entry.pin_override_id ?? null,
            entry.hash_prev ?? null,
            JSON.stringify(entry.metadata ?? {}),
          ],
        };
      },
    };
    await db.execute(queryObj);
  }
}

/**
 * Check whether a given action is classified as sensitive.
 * Useful for enforcing that callers always provide full audit context.
 */
export function isSensitiveAction(action: string): boolean {
  return SENSITIVE_ACTIONS.has(action);
}
