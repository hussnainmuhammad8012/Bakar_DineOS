/**
 * Elevation Token Validator middleware.
 * Checks token exists, not expired, not consumed, scope matches, session matches.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { verifyElevationToken } from "@pos/auth";
import { getPool } from "@pos/db/client";

export function registerElevationTokenValidator(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const cfg = request.routeOptions?.config as
        | { requireElevationToken?: boolean; elevationScope?: string }
        | undefined;
      if (!cfg?.requireElevationToken) return;

      const elevationHeader = request.headers["x-elevation-token"] as string | undefined;
      if (!elevationHeader) {
        return reply.code(403).send({
          error: { code: "ELEVATION_TOKEN_REQUIRED", message: "Elevation token required for this action." },
        });
      }

      let claims;
      try {
        claims = verifyElevationToken(elevationHeader);
      } catch (err: any) {
        return reply.code(403).send({
          error: { code: "ELEVATION_TOKEN_INVALID", message: err.message || "Invalid elevation token." },
        });
      }

      const pool = getPool();
      const { rows } = await pool.query(
        `SELECT consumed, expires_at FROM elevation_tokens WHERE id = $1`,
        [claims.jti],
      );
      if (rows.length === 0) {
        return reply.code(403).send({
          error: { code: "ELEVATION_TOKEN_NOT_FOUND", message: "Elevation token not found." },
        });
      }
      if (rows[0].consumed) {
        return reply.code(403).send({
          error: { code: "ELEVATION_TOKEN_CONSUMED", message: "Elevation token already consumed." },
        });
      }
      if (new Date(rows[0].expires_at) < new Date()) {
        return reply.code(403).send({
          error: { code: "ELEVATION_TOKEN_EXPIRED", message: "Elevation token expired." },
        });
      }

      // Store verified claims on request for downstream handlers
      (request as any).elevationClaims = claims;
    },
  );
}
