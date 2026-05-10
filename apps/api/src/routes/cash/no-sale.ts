/**
 * Cash No-Sale route — TRANSFORMATION_PLAN Phase 5 (GAP-040, GAP-027)
 * Opens cash drawer without transaction; rate-limited per shift per user.
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CashNoSaleSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

const NO_SALE_MAX_PER_SHIFT = Number(process.env["NO_SALE_MAX_PER_SHIFT"] ?? 3);

export const registerCashNoSaleRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/no-sale", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CashNoSaleSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const sessionRes = await client.query(
        `SELECT id, outlet_id, closed_at, no_sale_count FROM cash_drawer_sessions
         WHERE id = $1 AND tenant_id = $2 AND register_id = $3
         LIMIT 1`,
        [body.session_id, tenantId, body.register_id],
      );
      const session = sessionRes.rows[0] as Record<string, unknown> | undefined;
      if (!session) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "SESSION_NOT_FOUND", message: "Cash drawer session not found." } });
      }
      if (session.closed_at) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "SESSION_CLOSED", message: "Cash drawer session is already closed." } });
      }

      const currentCount = Number(session.no_sale_count ?? 0);
      if (currentCount >= NO_SALE_MAX_PER_SHIFT) {
        await client.query("ROLLBACK");
        return reply.code(429).send({
          error: { code: "NO_SALE_RATE_LIMIT", message: `No-sale limit reached (${NO_SALE_MAX_PER_SHIFT} per shift).` },
        });
      }

      const movementRes = await client.query(
        `INSERT INTO cash_movements (
           id, tenant_id, outlet_id, register_id, session_id, type, amount_pkr, reason, performed_by, created_at
         ) VALUES (gen_random_uuid(), $1, $2, $3, $4, 'no_sale', 0, $5, $6, now())
         RETURNING *`,
        [tenantId, session.outlet_id, body.register_id, body.session_id, body.reason ?? "Drawer open without sale", userId],
      );
      const movement = movementRes.rows[0];

      await client.query(
        `UPDATE cash_drawer_sessions SET no_sale_count = no_sale_count + 1, updated_at = now()
         WHERE id = $1 AND tenant_id = $2`,
        [body.session_id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(session.outlet_id),
        module: "cash",
        action: "cash:no_sale",
        resource_type: "cash_movement",
        resource_id: String(movement.id),
        after_state: {
          no_sale_count: currentCount + 1,
          max_allowed: NO_SALE_MAX_PER_SHIFT,
          reason: body.reason ?? "Drawer open without sale",
        },
      });

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, data: movement });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
