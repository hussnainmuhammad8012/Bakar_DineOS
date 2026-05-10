/**
 * Cash Float Drop route — TRANSFORMATION_PLAN Phase 5 (GAP-039, GAP-026)
 * Records excess cash removal; requires witnessed_by (two-person count).
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CashFloatDropSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

export const registerCashFloatDropRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/float-drop", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CashFloatDropSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const sessionRes = await client.query(
        `SELECT id, outlet_id, closed_at FROM cash_drawer_sessions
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

      const movementRes = await client.query(
        `INSERT INTO cash_movements (
           id, tenant_id, outlet_id, register_id, session_id, type, amount_pkr, reason, performed_by, witnessed_by, created_at
         ) VALUES (gen_random_uuid(), $1, $2, $3, $4, 'float_drop', $5, $6, $7, $8, now())
         RETURNING *`,
        [tenantId, session.outlet_id, body.register_id, body.session_id, body.amount_pkr, body.reason, userId, body.witnessed_by],
      );
      const movement = movementRes.rows[0];

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(session.outlet_id),
        module: "cash",
        action: "cash:float_drop",
        resource_type: "cash_movement",
        resource_id: String(movement.id),
        after_state: {
          amount_pkr: body.amount_pkr,
          reason: body.reason,
          witnessed_by: body.witnessed_by,
          register_id: body.register_id,
          session_id: body.session_id,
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
