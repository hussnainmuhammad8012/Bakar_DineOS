/**
 * B-006 — Redis JWT blocklist
 *
 * On logout, the token's `jti` is added to a Redis blocklist with a TTL
 * equal to the token's remaining lifetime. Every authenticated request
 * checks this blocklist before proceeding.
 *
 * Key format: `jwt:blocklist:<jti>`
 * Value: '1' (presence check only)
 * TTL: seconds until token expiry
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

/**
 * Add a token's jti to the blocklist.
 * @param redis - ioredis client instance
 * @param jti   - JWT ID from the token claims
 * @param exp   - Token expiry timestamp (seconds since epoch)
 */
export async function blockToken(
  redis: { set: (key: string, value: string, mode: string, ttl: number) => Promise<unknown> },
  jti: string,
  exp: number,
): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const ttl = exp - now;
  if (ttl <= 0) return; // Already expired, no need to blocklist

  await redis.set(`jwt:blocklist:${jti}`, '1', 'EX', ttl);
}

/**
 * Check if a token's jti is in the blocklist.
 * @param redis - ioredis client instance
 * @param jti   - JWT ID from the token claims
 * @returns true if the token is blocklisted (should be rejected)
 */
export async function isTokenBlocked(
  redis: { get: (key: string) => Promise<string | null> },
  jti: string,
): Promise<boolean> {
  const result = await redis.get(`jwt:blocklist:${jti}`);
  return result !== null;
}

/**
 * Fastify preHandler hook that checks the JWT blocklist on every
 * authenticated request.
 *
 * Attach this hook to the Fastify instance after the auth middleware
 * so that `request.authUser` is already populated.
 *
 * @example
 * ```ts
 * import { createBlocklistHook } from './jwt-blocklist';
 * fastify.addHook('preHandler', createBlocklistHook(redis));
 * ```
 */
export function createBlocklistHook(redis: { get: (key: string) => Promise<string | null> }) {
  return async function jwtBlocklistCheck(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    // Skip unauthenticated routes
    const authUser = (request as any).authUser;
    if (!authUser?.jti) return;

    const blocked = await isTokenBlocked(redis, authUser.jti);
    if (blocked) {
      reply.code(401).send({
        error: {
          code: 'TOKEN_REVOKED',
          message: 'This token has been revoked. Please login again.',
        },
      });
    }
  };
}

/**
 * Register the /auth/logout endpoint that blocklists the current token.
 *
 * @example
 * ```ts
 * registerLogoutRoute(fastify, redis);
 * ```
 */
export function registerLogoutRoute(
  fastify: FastifyInstance,
  redis: { set: (key: string, value: string, mode: string, ttl: number) => Promise<unknown> },
): void {
  fastify.post('/auth/logout', async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = (request as any).authUser;
    if (!authUser?.jti || !authUser?.exp) {
      return reply.code(400).send({
        error: { code: 'NO_TOKEN', message: 'No valid token to revoke.' },
      });
    }

    await blockToken(redis, authUser.jti, authUser.exp);

    return { success: true, message: 'Token revoked successfully.' };
  });
}
