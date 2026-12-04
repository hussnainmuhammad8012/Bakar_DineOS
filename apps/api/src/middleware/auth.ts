/**
 * Auth middleware for tenant API (Part 6.0 + Part 4.2 + B-005 + B-006)
 *
 * B-005: Routes are dispatched to context-specific JWT verification:
 *   • POS context      – /api/v1/sync/* paths, or any request with the
 *                        x-pos-client: true header
 *   • Dashboard context – everything else (manager web app)
 *
 * B-006 hardening:
 *   1. Debug console.log calls removed — no payload/path leakage.
 *   2. Tokens missing the `outlet_scope` claim are rejected with 401
 *      TOKEN_MISSING_CLAIMS (defaulting to 'all' was a privilege-escalation).
 *   3. Redis blocklist checked on every request — revoked JTIs (written by
 *      the logout handler) receive 401 TOKEN_REVOKED.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { verifyAccessToken } from "@pos/auth";
import type { JwtContext } from "@pos/auth";
import { getRedis } from "../redis.ts";

export interface AuthenticatedUser {
  id: string;
  tenantId: string;
  roleKeys: string[];
  outletScope: "all" | string[];
  shiftSessionId: string | null;
  deviceId?: string | undefined;
  jti: string;
  /** The JWT context this token was issued for. */
  ctx: JwtContext;
}

/** Convert outletScope union to the comma-separated string expected by withTenant */
export function outletScopeStr(scope: "all" | string[]): string {
  return scope === "all" ? "all" : scope.join(",");
}

declare module "fastify" {
  interface FastifyRequest {
    authUser: AuthenticatedUser;
  }
}

/**
 * Determine the expected JWT context for a given request.
 *
 * Rules (checked in order):
 *   1. Explicit POS client header  → 'pos'
 *   2. Sync path prefix            → 'pos'
 *   3. Everything else             → 'dashboard'
 */
function resolveExpectedContext(request: FastifyRequest): JwtContext {
  if (request.headers["x-pos-client"] === "true") {
    return "pos";
  }

  const path = request.routerPath ?? request.url;

  if (path.startsWith("/api/v1/sync/")) {
    return "pos";
  }

  return "dashboard";
}

/** Redis key for a blocked JTI */
function blocklistKey(jti: string): string {
  return `jwt:blocklist:${jti}`;
}

export function registerAuthMiddleware(fastify: FastifyInstance) {
  fastify.decorateRequest("authUser", null);

  fastify.addHook("preHandler", async (request: FastifyRequest, reply) => {
    const path = request.routerPath ?? request.url;

    // B-010: /api/v1/sync/heartbeat is intentionally NOT in this list —
    // heartbeat requires a valid POS JWT so device identity can be asserted.
    const isPublic =
      path === "/health" ||
      path === "/ready" ||
      path === "/api/v1/auth/login" ||
      path === "/api/v1/auth/refresh" ||
      path === "/api/v1/auth/logout" ||
      path.startsWith("/api/v1/webhooks/");

    if (isPublic) return;

    const authHeader = request.headers["authorization"];
    if (!authHeader?.startsWith("Bearer ")) {
      return reply.code(401).send({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or invalid Authorization header",
        },
      });
    }

    const token = authHeader.slice(7);
    const expectedCtx = resolveExpectedContext(request);

    let payload: ReturnType<typeof verifyAccessToken>;
    try {
      payload = verifyAccessToken(token, expectedCtx);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "JWT verification failed";

      if (message.includes("TOKEN_CTX_MISMATCH")) {
        return reply.code(403).send({
          error: {
            code: "TOKEN_CTX_MISMATCH",
            message: "Token context does not match endpoint",
          },
        });
      }

      return reply.code(401).send({
        error: { code: "TOKEN_INVALID", message: "JWT verification failed" },
      });
    }

    // Dashboard refresh tokens must never be accepted as API access tokens.
    if (expectedCtx === "dashboard" && payload["token_type"] !== "access") {
      return reply.code(401).send({
        error: {
          code: "TOKEN_TYPE_INVALID",
          message: "A dashboard access token is required",
        },
      });
    }

    const userId = payload["sub"];
    const tenantId = payload["tenant_id"] ?? payload["tenantId"];
    const roleKeys = payload["role_keys"];
    const outletScope = payload["outlet_scope"];
    const jti = payload["jti"];

    const validOutletScope =
      outletScope === "all" ||
      (Array.isArray(outletScope) &&
        outletScope.every(
          (outletId) =>
            typeof outletId === "string" &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(outletId),
        ));

    if (
      typeof userId !== "string" ||
      !userId ||
      typeof tenantId !== "string" ||
      !tenantId ||
      typeof jti !== "string" ||
      !jti ||
      !validOutletScope ||
      (roleKeys !== undefined &&
        (!Array.isArray(roleKeys) || !roleKeys.every((role) => typeof role === "string"))) ||
      (expectedCtx === "dashboard" &&
        (!Array.isArray(roleKeys) || roleKeys.length === 0))
    ) {
      return reply.code(401).send({
        error: {
          code: "TOKEN_MISSING_CLAIMS",
          message: "Token is missing or contains invalid required claims",
        },
      });
    }

    // ── B-006 #3: Redis blocklist check ───────────────────────────────────
    if (jti) {
      try {
        const redis = getRedis();
        const blocked = await redis.exists(blocklistKey(jti));
        if (blocked) {
          return reply.code(401).send({
            error: { code: "TOKEN_REVOKED", message: "Token has been revoked" },
          });
        }
      } catch (redisErr) {
        // Log the error but do NOT fail open — if Redis is unreachable we
        // reject to avoid silently accepting revoked tokens.
        (request.log as any).error(
          { err: redisErr },
          "Redis blocklist check failed — rejecting request",
        );
        return reply.code(503).send({
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "Authentication service temporarily unavailable",
          },
        });
      }
    }

    request.authUser = {
      id: userId,
      tenantId,
      roleKeys: (roleKeys as string[] | undefined) ?? [],
      outletScope: outletScope as "all" | string[],
      shiftSessionId:
        (payload["shift_session_id"] as string | null | undefined) ?? null,
      deviceId: payload["device_id"] as string | undefined,
      jti,
      ctx: payload["ctx"],
    };
  });
}

/**
 * Write a JTI to the Redis blocklist.
 *
 * @param jti       - The token's `jti` claim
 * @param ttlSeconds - TTL in seconds (should equal remaining token lifetime)
 */
export async function blockToken(
  jti: string,
  ttlSeconds: number,
): Promise<boolean> {
  if (!jti || ttlSeconds <= 0) return false;
  const redis = getRedis();
  // NX makes refresh-token consumption atomic across tabs and server instances.
  // A token can be consumed only once, even when requests arrive concurrently.
  const result = await redis.set(blocklistKey(jti), "1", "EX", ttlSeconds, "NX");
  return result === "OK";
}


/** Return whether a token identifier has been revoked. */
export async function isTokenBlocked(jti: string): Promise<boolean> {
  if (!jti) return false;
  const redis = getRedis();
  return (await redis.exists(blocklistKey(jti))) > 0;
}
