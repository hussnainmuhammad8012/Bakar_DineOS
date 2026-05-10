/**
 * Cash Pay-Out route — TRANSFORMATION_PLAN Phase 5 (GAP-038, GAP-025)
 * Records cash removed from drawer with reason; requires manager override token.
 */
import type { FastifyPluginAsync } from "fastify";
import jwt from "jsonwebtoken";
import { getPool } from "@pos/db/client";
import { verifyElevationToken } from "@pos/auth";
import { CashPayOutSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

export const registerCashPayOutRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/pay-out", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CashPayOutSchema.parse(request.body);

    const overrideSecret =
      process.env["JWT_SECRET_OVERRIDE"] ??
      process.env["JWT_SECRET_DASHBOARD"] ??
      process.env["JWT_SECRET"];
    if (!overrideSecret) {
      return reply.code(500).send({ error: { code: "SERVER_ERROR", message: "Server misconfiguration." } });
    }

    const token = body.override_token;
    if (!token) {
      return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_REQUIRED", message: "Manager override token is required for pay-out." } });
    }

    let tokenJti = "";
    try {
      const ev = verifyElevationToken(token);
      if (!ev.permission_key.includes("cash:pay_out")) {
        return reply.code(403).send({ error: { code: "ELEVATION_TOKEN_MISSING_PERMISSION", message: "Elevation token must grant cash:pay_out." } });
      }
      tokenJti = ev.jti;
    } catch {
      const payload = jwt.verify(token, overrideSecret, { algorithms: ["HS256"], issuer: "dine-os" }) as Record<string, unknown>;
      if (payload.purpose !== "pin_override" || !String(payload.permission_key ?? "").includes("cash:pay_out")) {
        return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_INVALID", message: "Override token must grant cash:pay_out." } });
      }
      tokenJti = String(payload.jti ?? "");
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const pinRes = await client.query(
        `SELECT id, used_at, expires_at
         FROM pin_override_logs
         WHERE tenant_id = $1 AND (override_token_jti = $2 OR elevation_token_jti = $2)
         LIMIT 1`,
        [tenantId, tokenJti],
      );
      const pin = pinRes.rows[0] as Record<string, unknown> | undefined;
      if (!pin || pin.used_at || new Date(String(pin.expires_at)) < new Date()) {
        await client.query("ROLLBACK");
        return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_NOT_USABLE", message: "Override token not usable." } });
      }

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
           id, tenant_id, outlet_id, register_id, session_id, type, amount_pkr, reason, performed_by, created_at
         ) VALUES (gen_random_uuid(), $1, $2, $3, $4, 'pay_out', $5, $6, $7, now())
         RETURNING *`,
        [tenantId, session.outlet_id, body.register_id, body.session_id, body.amount_pkr, body.reason, userId],
      );
      const movement = movementRes.rows[0];

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(session.outlet_id),
        module: "cash",
        action: "cash:pay_out",
        resource_type: "cash_movement",
        resource_id: String(movement.id),
        after_state: {
          amount_pkr: body.amount_pkr,
          reason: body.reason,
          register_id: body.register_id,
          session_id: body.session_id,
        },
      });

      await client.query(
        `UPDATE pin_override_logs SET used_at = now()
         WHERE id = $1 AND tenant_id = $2 AND used_at IS NULL`,
        [pin.id, tenantId],
      );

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
