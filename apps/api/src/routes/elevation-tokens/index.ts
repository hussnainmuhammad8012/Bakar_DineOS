/**
 * Elevation Token API — MISSING_FEATURES_REGISTER §7.1
 * POST /elevation-tokens — Issue manager elevation token with TTL and scope
 * POST /elevation-tokens/:id/consume — Consume token for single-use actions
 * GET  /elevation-tokens/active — List active tokens for session
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import {
  ElevationTokenIssueSchema,
  ElevationTokenConsumeSchema,
} from "@pos/validators/api/elevation";
import {
  signElevationToken,
  verifyElevationToken,
} from "@pos/auth";
import { auditWrite } from "../../middleware/audit-write.ts";
import { ulid } from "@pos/sync-protocol";

const elevationTokenRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /elevation-tokens — Issue
  fastify.post("/", async (request, reply) => {
    const { tenantId, id: userId, roleKeys } = request.authUser;
    const body = ElevationTokenIssueSchema.parse(request.body);

    // Manager+ only
    const hasElevateRole = roleKeys.some((r: string) =>
      ["owner", "manager", "superadmin", "branch_manager"].includes(r),
    );
    if (!hasElevateRole) {
      return reply.code(403).send({
        error: { code: "ELEVATION_FORBIDDEN", message: "Manager or higher required to issue elevation tokens." },
      });
    }

    // The current issue contract has no independent approver authentication.
    // Keep issuance disabled unless a future, independently authenticated
    // approval workflow explicitly enables this feature.
    if (process.env["FF_INDEPENDENT_ELEVATION_APPROVAL"] !== "true") {
      return reply.code(403).send({
        error: {
          code: "INDEPENDENT_APPROVAL_REQUIRED",
          message: "Elevation tokens are disabled until a separate approver can authenticate and approve the request.",
        },
      });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const jti = ulid();
      const issuedAt = new Date();
      const expiresAt = new Date(Date.now() + body.ttl_seconds * 1000);

      // Insert into DB for revocation/tracking
      const insertRes = await client.query(
        `INSERT INTO elevation_tokens (
           id, tenant_id, outlet_id, issuer_id, terminal_id, session_id,
           scope, ttl_seconds, issued_at, expires_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          jti, tenantId, body.outlet_id, userId, body.terminal_id, body.session_id,
          body.scope, body.ttl_seconds, issuedAt, expiresAt,
        ],
      );

      // Sign JWT
      const token = signElevationToken({
        requesterId: userId,
        approverId: userId,
        permissionKey: body.permission_key,
        terminalId: body.terminal_id,
        jti,
      });

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: body.outlet_id,
        module: "rbac",
        action: "elevation_token.issued",
        resource_type: "elevation_token",
        resource_id: jti,
        after_state: { scope: body.scope, ttl_seconds: body.ttl_seconds, terminal_id: body.terminal_id },
      });

      await client.query("COMMIT");

      return reply.code(201).send({
        success: true,
        data: {
          token,
          db_record: insertRes.rows[0],
          expires_at: expiresAt.toISOString(),
        },
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // POST /elevation-tokens/:id/consume
  fastify.post("/:id/consume", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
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

      // Check DB record
      const dbRes = await client.query(
        `SELECT id, tenant_id, consumed_at, is_revoked, expires_at
         FROM elevation_tokens
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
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
      await client.query(
        `UPDATE elevation_tokens
         SET consumed_at = NOW(), consumed_for_action = $1
         WHERE id = $2 AND tenant_id = $3`,
        [body.action, id, tenantId],
      );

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
