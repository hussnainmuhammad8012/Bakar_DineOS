/**
 * apps/api/src/middleware/idempotency.ts
 *
 * B-011 — Idempotency on order create + payment create.
 *
 * Usage
 * -----
 * Wrap a route handler with `withIdempotency(request, reply, handler)`, or
 * register the `idempotencyPreHandler` Fastify hook on the specific routes
 * that need it.
 *
 * Redis key format:
 *   idempotency:<tenant_id>:<X-Idempotency-Key>
 *
 * Behaviour:
 *   - If the key is absent → pass through (no-op).
 *   - If the key exists in Redis → return the cached body immediately (HTTP 200).
 *   - After a successful response → store the body in Redis with a 24-hour TTL.
 */

import Redis from 'ioredis';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { logger } from '@pos/logger';

// ─── Redis singleton ──────────────────────────────────────────────────────────

let _redis: Redis | null = null;

function getRedis(): Redis {
  if (!_redis) {
    const url = process.env['REDIS_URL'];
    _redis = url
      ? new Redis(url, { lazyConnect: false, enableOfflineQueue: false })
      : new Redis({
          host: process.env['REDIS_HOST'] ?? 'localhost',
          port: Number(process.env['REDIS_PORT'] ?? 6379),
          lazyConnect: false,
          enableOfflineQueue: false,
        });

    _redis.on('error', (err: Error) => {
      // Log but never crash the API — idempotency is best-effort if Redis is down
      logger.warn({ err }, '[idempotency] Redis connection error');
    });
  }
  return _redis;
}

// ─── TTL ─────────────────────────────────────────────────────────────────────

const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24; // 24 hours

// ─── Key builder ─────────────────────────────────────────────────────────────

function buildRedisKey(tenantId: string, idempotencyKey: string): string {
  return `idempotency:${tenantId}:${idempotencyKey}`;
}

// ─── Cached response shape ────────────────────────────────────────────────────

interface CachedResponse {
  statusCode: number;
  body:       unknown;
}

// ─── Core helper ─────────────────────────────────────────────────────────────

/**
 * Wraps a Fastify route handler with idempotency logic.
 *
 * @param request   - The current Fastify request (must have authUser attached)
 * @param reply     - The current Fastify reply
 * @param handler   - The actual route logic; should return the response body
 * @returns         - Either the cached body or the result of handler()
 */
export async function withIdempotency<T>(
  request: FastifyRequest,
  reply:   FastifyReply,
  handler: () => Promise<T>,
): Promise<T | void> {
  const idempotencyKey = request.headers['x-idempotency-key'] as string | undefined;

  // If no key provided, skip idempotency entirely
  if (!idempotencyKey) {
    return handler();
  }

  const tenantId = request.authUser?.tenantId;
  if (!tenantId) {
    return handler();
  }

  const redisKey = buildRedisKey(tenantId, idempotencyKey);
  const redis    = getRedis();

  // ── Check cache ─────────────────────────────────────────────────────────────
  let cached: CachedResponse | null = null;
  try {
    const raw = await redis.get(redisKey);
    if (raw) {
      cached = JSON.parse(raw) as CachedResponse;
    }
  } catch (err) {
    // Redis unavailable — proceed as if no cache (best-effort)
    logger.warn({ err, redisKey }, '[idempotency] Failed to read from Redis; proceeding without cache');
  }

  if (cached) {
    logger.info({ redisKey }, '[idempotency] Cache hit — returning cached response');
    reply.code(cached.statusCode);
    return reply.send(cached.body) as unknown as T;
  }

  // ── Execute handler ─────────────────────────────────────────────────────────
  const result = await handler();

  // ── Store result in Redis ────────────────────────────────────────────────────
  const statusCode = reply.statusCode || 200;
  const toCache: CachedResponse = { statusCode, body: result };

  try {
    await redis.setex(redisKey, IDEMPOTENCY_TTL_SECONDS, JSON.stringify(toCache));
    logger.debug({ redisKey, ttl: IDEMPOTENCY_TTL_SECONDS }, '[idempotency] Response cached');
  } catch (err) {
    // Not fatal — the request succeeded, we just can't cache it
    logger.warn({ err, redisKey }, '[idempotency] Failed to write to Redis; response not cached');
  }

  return result;
}

// ─── Exported for direct use in route files ───────────────────────────────────

export { getRedis };
