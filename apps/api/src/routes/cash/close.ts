/**
 * Cash Close (Blind Cash Close) route — TRANSFORMATION_PLAN Phase 5 (GAP-041)
 * Cashier enters counted amount without seeing system expected;
 * server computes variance; emits audit event with variance.
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CashCloseSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

export const registerCashCloseRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/close", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CashCloseSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const sessionRes = await client.query(
        `SELECT id, outlet_id, closed_at, expected_cash_pkr, opening_float_pkr, business_day_id
         FROM cash_drawer_sessions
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

      const expectedCash = Number(session.expected_cash_pkr ?? 0);
      const countedCash = Number(body.counted_cash_pkr);
      const variance = countedCash - expectedCash;

      await client.query(
        `UPDATE cash_drawer_sessions
         SET closed_by = $1, closed_at = now(), counted_cash_pkr = $2, variance_pkr = $3, variance_reason = $4, updated_at = now()
         WHERE id = $5 AND tenant_id = $6`,
        [userId, countedCash, variance, body.variance_reason ?? null, body.session_id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(session.outlet_id),
        module: "cash",
        action: "cash:blind_close",
        resource_type: "cash_drawer_session",
        resource_id: String(session.id),
        after_state: {
          counted_cash_pkr: countedCash,
          expected_cash_pkr: expectedCash,
          variance_pkr: variance,
          variance_reason: body.variance_reason ?? null,
        },
      });

      await client.query("COMMIT");
      return reply.code(201).send({
        success: true,
        counted_cash_pkr: countedCash,
        expected_cash_pkr: expectedCash,
        variance_pkr: variance,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
