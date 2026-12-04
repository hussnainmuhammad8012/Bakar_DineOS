/**
 * Receipt Reprint route — TRANSFORMATION_PLAN Phase 5 (GAP-044)
 * POST /orders/:id/reprint: creates audit log entry and returns receipt
 * payload with is_duplicate: true flag.
 */
import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "crypto";
import { assertTenantContext, getPool } from "@pos/db/client";
import { ReceiptReprintSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

const WEB_DASHBOARD_TERMINAL_ID = "00000000-0000-4000-8000-000000000000";

export function resolveReprintTerminalId(deviceId: unknown): string {
  return typeof deviceId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId)
    ? deviceId
    : WEB_DASHBOARD_TERMINAL_ID;
}

export const registerReceiptReprintRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/:id/reprint", async (request, reply) => {
    const { tenantId, id: userId, deviceId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = ReceiptReprintSchema.parse(request.body);

    const allowedRoles = new Set([
      "owner", "admin", "outlet_manager", "manager", "cashier",
    ]);
    if (!roleKeys.some((role) => allowedRoles.has(role))) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "You cannot reprint receipts." },
      });
    }

    if (body.order_id !== id) {
      return reply.code(400).send({
        error: { code: "ORDER_ID_MISMATCH", message: "Order ID does not match the request path." },
      });
    }

    const outletIds = outletScope === "all"
      ? null
      : Array.isArray(outletScope)
        ? outletScope
        : [];

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE pos_app");
      const outletScopeValue = outletIds === null ? "all" : outletIds.join(",");
      await client.query(
        `SELECT
          set_config('app.current_tenant_id', $1, true),
          set_config('app.current_user_id', $2, true),
          set_config('app.current_role', $3, true),
          set_config('app.is_superadmin', 'false', true),
          set_config('app.current_outlet_scope', $4, true)`,
        [tenantId, userId, roleKeys[0] ?? "cashier", outletScopeValue],
      );
      await assertTenantContext(client);

      const orderRes = await client.query(
        `SELECT id, outlet_id, bill_number, status, subtotal_pkr, discount_pkr, gst_pkr, service_charge_pkr, total_pkr,
                order_type, table_id, customer_name, created_at
         FROM orders
         WHERE id = $1 AND tenant_id = $2
           AND ($3::uuid[] IS NULL OR outlet_id = ANY($3::uuid[]))
         LIMIT 1`,
        [id, tenantId, outletIds],
      );
      const order = orderRes.rows[0] as Record<string, unknown> | undefined;
      if (!order) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Order not found." } });
      }

      const itemsRes = await client.query(
        `SELECT name, qty, unit_price_pkr, line_total_pkr AS total_pkr
         FROM order_items
         WHERE order_id = $1 AND tenant_id = $2
         ORDER BY created_at ASC`,
        [id, tenantId],
      );

      const paymentsRes = await client.query(
        `SELECT method, amount_pkr, change_pkr
         FROM payments
         WHERE order_id = $1 AND tenant_id = $2 AND is_voided = FALSE
         ORDER BY created_at ASC`,
        [id, tenantId],
      );

      // ── Reprint logs (MISSING_FEATURES_REGISTER §8) ────────────────────────
      // reprint_logs.terminal_id is a UUID. Browser dashboard sessions do not
      // have a POS device ID, so record the documented web-terminal sentinel.
      const terminalId = resolveReprintTerminalId(deviceId);
      await client.query(
        `INSERT INTO reprint_logs (id, tenant_id, outlet_id, order_id, actor_id, terminal_id, reprint_type, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())`,
        [randomUUID(), tenantId, order.outlet_id, id, userId, terminalId, "duplicate"],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(order.outlet_id),
        module: "orders",
        action: "receipt:reprinted",
        resource_type: "order",
        resource_id: id,
        after_state: {
          terminal: terminalId,
          timestamp: new Date().toISOString(),
        },
      });

      await client.query("COMMIT");

      return reply.code(200).send({
        success: true,
        is_duplicate: true,
        order: {
          id: order.id,
          bill_number: order.bill_number,
          order_type: order.order_type,
          table_id: order.table_id,
          customer_name: order.customer_name,
          created_at: order.created_at,
          subtotal_pkr: order.subtotal_pkr,
          discount_pkr: order.discount_pkr,
          gst_pkr: order.gst_pkr,
          service_charge_pkr: order.service_charge_pkr,
          total_pkr: order.total_pkr,
        },
        items: itemsRes.rows,
        payments: paymentsRes.rows,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
