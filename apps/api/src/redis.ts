/**
 * apps/api/src/redis.ts
 *
 * Redis singleton — one ioredis client per process.
 * Used for:
 *   - JWT blocklist (B-006)
 *   - Socket.IO Redis adapter (websocket)
 *   - BullMQ queues
 *
 * Import `getRedis()` wherever you need the client.
 * Never instantiate ioredis directly in other modules.
 */
import Redis from 'ioredis';
import { logger } from '@pos/logger';

let _redis: Redis | null = null;

/**
 * Returns the singleton ioredis client.
 * Connects lazily on first call.
 * Throws if REDIS_URL is not set.
 */
export function getRedis(): Redis {
  if (_redis !== null) return _redis;

  const redisUrl = process.env['REDIS_URL'];
  if (!redisUrl) {
    throw new Error(
      'REDIS_URL environment variable is not set. Cannot create Redis client.',
    );
  }

  _redis = new Redis(redisUrl, {
    // Reconnect with exponential backoff, max 30s.
    retryStrategy: (times) => Math.min(times * 100, 30_000),
    maxRetriesPerRequest: null, // required for BullMQ
    enableReadyCheck: true,
    lazyConnect: false,
  });

  _redis.on('error', (err) => {
    logger.error({ err }, 'Redis client error');
  });

  _redis.on('connect', () => {
    logger.info('Redis client connected');
  });

  _redis.on('ready', () => {
    logger.debug('Redis client ready');
  });

  return _redis;
}

/**
 * Gracefully closes the Redis connection.
 * Called during SIGTERM shutdown.
 */
export async function closeRedis(): Promise<void> {
  if (_redis) {
    await _redis.quit();
    _redis = null;
    logger.info('Redis client closed');
  }
}
