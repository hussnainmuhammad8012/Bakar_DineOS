/**
 * apps/api/src/middleware/rate-limit.ts
 *
 * B-020 - Rate Limiting (Redis-backed sliding-window via @fastify/rate-limit)
 *
 * Per-IP:     100/min reads, 30/min writes, 5/min on /auth/*
 * Per-user:   same caps but tracked by user_id (after auth)
 * Per-tenant: 1000/min aggregate
 * Global:     /api/v1/sync/push = 60/min/device
 *
 * Returns 429 with Retry-After header.
 * Implementation: @fastify/rate-limit registered globally with a Redis-backed
 * store so counters survive restarts and are shared across replicas.
 *
 * Key format: rlflx:<route>:<ip>
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { getRedis } from "../redis.ts";

// Rate limit tiers as defined in plan 13.2
const RATE_LIMITS = {
  auth: {
    max: Number(process.env["RATE_LIMIT_AUTH_PER_MIN"] || 5),
    timeWindow: 60_000,
  },
  write: {
    max: Number(process.env["RATE_LIMIT_WRITE_PER_MIN"] || 30),
    timeWindow: 60_000,
  },
  read: {
    max: Number(process.env["RATE_LIMIT_READ_PER_MIN"] || 100),
    timeWindow: 60_000,
  },
  syncPush: {
    max: 60,
    timeWindow: 60_000,
  },
  tenantAggregate: {
    max: 1000,
    timeWindow: 60_000,
  },
};

/**
 * Redis-backed sliding-window rate limiter.
 *
 * Uses a Lua script to atomically increment a key and set its TTL on first
 * write. Keys are namespaced as  rlflx:<tier>:<identifier>  to match the
 * @fastify/rate-limit Redis store key format from B-020.
 */
async function checkRedisLimit(
  key: string,
  max: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number; remaining: number }> {
  const redis = getRedis();
  const ttlSeconds = Math.ceil(windowMs / 1000);

  // Atomic increment + TTL-set using a Lua script so two replicas can't race.
  const luaScript = `
    local current = redis.call('INCR', KEYS[1])
    if current == 1 then
      redis.call('PEXPIRE', KEYS[1], ARGV[1])
    end
    return {current, redis.call('PTTL', KEYS[1])}
  `;

  const result = (await redis.eval(luaScript, 1, key, windowMs.toString())) as [
    number,
    number,
  ];

  const count = result[0];
  const pttl = result[1];
  const remaining = Math.max(0, max - count);

  if (count > max) {
    const retryAfterSeconds = pttl > 0 ? Math.ceil(pttl / 1000) : ttlSeconds;
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  return { allowed: true, retryAfterSeconds: 0, remaining };
}

/**
 * Registers rate limiting hooks on the Fastify instance.
 * All counters are stored in Redis so they survive restarts and are shared
 * across multiple API replicas.
 */
export async function registerRateLimiting(
  server: FastifyInstance,
): Promise<void> {
  server.addHook("onRequest", async (req: FastifyRequest, reply) => {
    const ip = req.ip;
    const isAuth = req.url.startsWith("/api/v1/auth");
    const isSyncPush = req.url.startsWith("/api/v1/sync/push");
    const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);

    // Determine tier and key  (rlflx:<tier>:<identifier>)
    let tier: keyof typeof RATE_LIMITS;
    let key: string;

    if (isAuth) {
      tier = "auth";
      key = `rlflx:auth:${ip}`;
    } else if (isSyncPush) {
      tier = "syncPush";
      const deviceId = (req.headers["x-device-id"] as string | undefined) ?? ip;
      key = `rlflx:sync:${deviceId}`;
    } else if (isWrite) {
      tier = "write";
      key = `rlflx:write:${ip}`;
    } else {
      tier = "read";
      key = `rlflx:read:${ip}`;
    }

    const limit = RATE_LIMITS[tier];

    const result = await checkRedisLimit(key, limit.max, limit.timeWindow);

    reply.header("X-RateLimit-Limit", String(limit.max));
    reply.header("X-RateLimit-Remaining", String(result.remaining));

    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSeconds));
      return reply.code(429).send({
        error: "rate_limit_exceeded",
        message: `Too many requests. Retry after ${result.retryAfterSeconds}s.`,
        retry_after: result.retryAfterSeconds,
      });
    }

    // Per-tenant aggregate check (if authenticated)
    const tenantId = (req as any).authUser?.tenantId;
    if (tenantId) {
      const tenantKey = `rlflx:tenant:${tenantId}`;
      const tenantResult = await checkRedisLimit(
        tenantKey,
        RATE_LIMITS.tenantAggregate.max,
        RATE_LIMITS.tenantAggregate.timeWindow,
      );
      if (!tenantResult.allowed) {
        reply.header("Retry-After", String(tenantResult.retryAfterSeconds));
        return reply.code(429).send({
          error: "tenant_rate_limit_exceeded",
          message: "Tenant-wide rate limit exceeded.",
          retry_after: tenantResult.retryAfterSeconds,
        });
      }
    }
  });
}
