/**
 * Phase 2 — KDS-facing orders: no financial fields in payloads.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import { OrderQuerySchema } from "@pos/validators/api/orders";

const FINANCIAL_ORDER_KEYS = new Set([
  "subtotal_pkr",
  "discount_pkr",
  "discount_pct",
  "gst_pct",
  "gst_pkr",
  "service_charge_pct",
  "service_charge_pkr",
  "total_pkr",
  "paid_pkr",
  "change_pkr",
]);

const FINANCIAL_ITEM_KEYS = new Set([
  "unit_price_pkr",
  "discount_pkr",
  "line_total_pkr",
]);

const FINANCIAL_MODIFIER_KEYS = new Set(["unit_price_pkr"]);

function stripFinancial(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(stripFinancial);
  if (typeof value !== "object") return value;
  const o = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (FINANCIAL_ORDER_KEYS.has(k)) continue;
    out[k] = stripFinancial(v);
  }
  return out;
}

function stripItemFinancial(item: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(item)) {
    if (FINANCIAL_ITEM_KEYS.has(k)) continue;
    if (k === "modifiers" && Array.isArray(v)) {
      out[k] = v.map((m) => {
        if (m && typeof m === "object") {
          const mod = m as Record<string, unknown>;
          const mo: Record<string, unknown> = {};
          for (const [mk, mv] of Object.entries(mod)) {
            if (FINANCIAL_MODIFIER_KEYS.has(mk)) continue;
            mo[mk] = mv;
          }
          return mo;
        }
        return m;
      });
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function registerKdsOrderRoutes(fastify: FastifyInstance): void {
  fastify.get("/kds", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const q = OrderQuerySchema.parse((request as any).query);

    const STATUS_ALIAS: Record<string, string> = { in_kitchen: "sent_to_kitchen" };
    const VALID_STATUSES = new Set([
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
    ]);
    const statuses = q.status
      ? q.status
          .split(",")
          .map((s) => STATUS_ALIAS[s.trim()] ?? s.trim())
          .filter((s) => VALID_STATUSES.has(s))
      : [];

    const statusFilter =
      statuses.length === 0
        ? sql``
        : statuses.length === 1
          ? sql`AND o.status = ${statuses[0]}`
          : sql`AND o.status = ANY(ARRAY[${sql.join(statuses.map((s) => sql`${s}`), sql`, `)}]::order_status[])`;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "kitchen",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT o.*, u.full_name as cashier_name
        FROM orders o
        LEFT JOIN users u ON o.cashier_user_id = u.id
        WHERE 1=1
          ${q.outlet_id ? sql`AND o.outlet_id = ${q.outlet_id}` : sql``}
          ${statusFilter}
          ${q.type ? sql`AND o.order_type = ${q.type}` : sql``}
          ${q.since ? sql`AND o.created_at >= ${q.since}` : sql``}
        ORDER BY o.created_at DESC
        LIMIT ${q.limit}
      `);

        const data: unknown[] = [];
        for (const row of rows.rows as Record<string, unknown>[]) {
          const orderId = row["id"] as string;
          const items = await db.execute(sql`
            SELECT oi.*, json_agg(oim.*) FILTER (WHERE oim.id IS NOT NULL) as modifiers
            FROM order_items oi
            LEFT JOIN order_item_modifiers oim ON oi.id = oim.order_item_id
            WHERE oi.order_id = ${orderId}
            GROUP BY oi.id
          `);
          const strippedItems = (items.rows as Record<string, unknown>[]).map(
            stripItemFinancial,
          );
          const base = stripFinancial(row) as Record<string, unknown>;
          base["items"] = strippedItems;
          data.push(base);
        }

        return { data, limit: q.limit };
      },
    );
  });
}
