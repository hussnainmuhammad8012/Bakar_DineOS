/**
 * Receipt Reprint route — TRANSFORMATION_PLAN Phase 5 (GAP-044)
 * POST /orders/:id/reprint: creates audit log entry and returns receipt
 * payload with is_duplicate: true flag.
 */
import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "crypto";
import { getPool } from "@pos/db/client";
import { ReceiptReprintSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

export const registerReceiptReprintRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/:id/reprint", async (request, reply) => {
    const { tenantId, id: userId, deviceId } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = ReceiptReprintSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const orderRes = await client.query(
        `SELECT id, outlet_id, status, subtotal_pkr, discount_pkr, gst_pkr, service_charge_pkr, total_pkr,
                order_type, table_id, customer_name, created_at
         FROM orders
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
        [id, tenantId],
      );
      const order = orderRes.rows[0] as Record<string, unknown> | undefined;
      if (!order) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Order not found." } });
      }

      const itemsRes = await client.query(
        `SELECT name, qty, unit_price_pkr, total_pkr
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
      await client.query(
        `INSERT INTO reprint_logs (id, tenant_id, outlet_id, order_id, actor_id, terminal_id, reprint_type, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())`,
        [randomUUID(), tenantId, order.outlet_id, id, userId, deviceId ?? request.ip, "duplicate"],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(order.outlet_id),
        module: "orders",
        action: "order:receipt_reprinted",
        resource_type: "order",
        resource_id: id,
        after_state: {
          terminal: deviceId ?? request.ip,
          timestamp: new Date().toISOString(),
        },
      });

      await client.query("COMMIT");

      return reply.code(200).send({
        success: true,
        is_duplicate: true,
        order: {
          id: order.id,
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
