/**
 * Elevation Token API — MISSING_FEATURES_REGISTER §7.1
 * POST /elevation-tokens — Issue manager elevation token with TTL and scope
 * POST /elevation-tokens/:id/consume — Consume token for single-use actions
 * GET  /elevation-tokens/active — List active tokens for session
 */
import type { FastifyPluginAsync } from "fastify";
import { assertTenantContext, getPool } from "@pos/db/client";
import { ElevationTokenConsumeSchema } from "@pos/validators/api/elevation";
import { verifyElevationToken } from "@pos/auth";
import { auditWrite } from "../../middleware/audit-write.ts";

const elevationTokenRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /elevation-tokens — Issue
  // Disabled until the API supports independent approver authentication.
  fastify.post("/", async (_request, reply) => {
    return reply.code(403).send({
      error: {
        code: "INDEPENDENT_APPROVAL_REQUIRED",
        message: "Elevation tokens are disabled until a separate approver can authenticate and approve the request.",
      },
    });
  });

  // POST /elevation-tokens/:id/consume
  fastify.post("/:id/consume", async (request, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = ElevationTokenConsumeSchema.parse(request.body);

    // Verify JWT signature + claims
    let claims;
    try {
      claims = verifyElevationToken(body.token);
    } catch (err: any) {
      return reply.code(403).send({
        error: { code: "ELEVATION_TOKEN_INVALID", message: err.message },
      });
    }

    if (claims.jti !== id) {
      return reply.code(403).send({
        error: { code: "ELEVATION_TOKEN_JTI_MISMATCH", message: "Token JTI does not match route parameter." },
      });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE pos_app");
      await client.query(
        `SELECT
          set_config('app.current_tenant_id', $1, true),
          set_config('app.current_user_id', $2, true),
          set_config('app.current_role', $3, true),
          set_config('app.is_superadmin', 'false', true),
          set_config('app.current_outlet_scope', $4, true)`,
        [tenantId, userId, roleKeys[0] ?? "cashier", Array.isArray(outletScope) ? outletScope.join(",") : outletScope],
      );
      await assertTenantContext(client);

      // Lock the token row so concurrent requests cannot both consume it.
      const dbRes = await client.query(
        `SELECT id, tenant_id, consumed_at, is_revoked, expires_at
         FROM elevation_tokens
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1
         FOR UPDATE`,
        [id, tenantId],
      );
      const dbRow = dbRes.rows[0] as Record<string, unknown> | undefined;
      if (!dbRow) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "ELEVATION_TOKEN_NOT_FOUND", message: "Token record not found." },
        });
      }
      if (dbRow.consumed_at) {
        await client.query("ROLLBACK");
        return reply.code(410).send({
          error: { code: "ELEVATION_TOKEN_CONSUMED", message: "Token has already been consumed." },
        });
      }
      if (dbRow.is_revoked) {
        await client.query("ROLLBACK");
        return reply.code(410).send({
          error: { code: "ELEVATION_TOKEN_REVOKED", message: "Token has been revoked." },
        });
      }
      if (new Date(dbRow.expires_at as string) < new Date()) {
        await client.query("ROLLBACK");
        return reply.code(410).send({
          error: { code: "ELEVATION_TOKEN_EXPIRED", message: "Token has expired." },
        });
      }

      // Mark consumed
      const consumed = await client.query(
        `UPDATE elevation_tokens
         SET consumed_at = NOW(), consumed_for_action = $1
         WHERE id = $2 AND tenant_id = $3
           AND consumed_at IS NULL AND is_revoked = false
           AND expires_at > NOW()`,
        [body.action, id, tenantId],
      );
      if (consumed.rowCount !== 1) {
        await client.query("ROLLBACK");
        return reply.code(409).send({
          error: { code: "ELEVATION_TOKEN_CONSUMPTION_CONFLICT", message: "Token was already consumed or is no longer usable." },
        });
      }

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        module: "rbac",
        action: "elevation_token.consumed",
        resource_type: "elevation_token",
        resource_id: id,
        after_state: { action: body.action },
      });

      await client.query("COMMIT");

      return { success: true, consumed: true };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // GET /elevation-tokens/active — List active tokens for current user/session
  fastify.get("/active", async (request) => {
    const { tenantId, id: userId } = request.authUser;
    const query = request.query as Record<string, string>;
    const sessionId = query.session_id;

    const pool = getPool();
    const sqlQuery = sessionId
      ? `SELECT id, outlet_id, scope, ttl_seconds, issued_at, expires_at
         FROM elevation_tokens
         WHERE tenant_id = $1 AND issuer_id = $2 AND session_id = $3
           AND consumed_at IS NULL AND is_revoked = false AND expires_at > NOW()
         ORDER BY issued_at DESC`
      : `SELECT id, outlet_id, scope, ttl_seconds, issued_at, expires_at
         FROM elevation_tokens
         WHERE tenant_id = $1 AND issuer_id = $2
           AND consumed_at IS NULL AND is_revoked = false AND expires_at > NOW()
         ORDER BY issued_at DESC`;
    const params = sessionId ? [tenantId, userId, sessionId] : [tenantId, userId];

    const { rows } = await pool.query(sqlQuery, params);
    return { data: rows };
  });
};

export default elevationTokenRoutes;
