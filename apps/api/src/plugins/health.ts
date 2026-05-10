/**
 * B-023 — Graceful shutdown + real /health endpoint
 *
 * /health returns:
 *   - status: 'ok' | 'degraded' | 'down'
 *   - db: connection pool health
 *   - redis: connection health
 *   - uptime: process uptime
 *   - memory: heap usage
 *
 * SIGTERM handler:
 *   1. Set health to 'draining' (so load balancer stops sending traffic)
 *   2. Wait for active requests to complete (10s max)
 *   3. Close BullMQ workers
 *   4. Close DB pool
 *   5. Close Redis
 *   6. Exit 0
 */
import type { FastifyInstance } from 'fastify';

let isShuttingDown = false;

export function registerHealthRoute(
  fastify: FastifyInstance,
  deps: {
    pool?: any; // pg Pool
    redis?: any; // ioredis client
  },
) {
  fastify.get('/health', async (_request, reply) => {
    if (isShuttingDown) {
      return reply.code(503).send({
        status: 'draining',
        message: 'Server is shutting down. Stop sending requests.',
      });
    }

    const checks: Record<string, { ok: boolean; latency_ms: number; error?: string }> = {};

    // Database health check
    if (deps.pool) {
      const dbStart = Date.now();
      try {
        await deps.pool.query('SELECT 1');
        checks.database = { ok: true, latency_ms: Date.now() - dbStart };
      } catch (err: any) {
        checks.database = { ok: false, latency_ms: Date.now() - dbStart, error: err.message };
      }
    }

    // Redis health check
    if (deps.redis) {
      const redisStart = Date.now();
      try {
        await deps.redis.ping();
        checks.redis = { ok: true, latency_ms: Date.now() - redisStart };
      } catch (err: any) {
        checks.redis = { ok: false, latency_ms: Date.now() - redisStart, error: err.message };
      }
    }

    const allHealthy = Object.values(checks).every(c => c.ok);
    const someHealthy = Object.values(checks).some(c => c.ok);
    const status = allHealthy ? 'ok' : someHealthy ? 'degraded' : 'down';
    const statusCode = allHealthy ? 200 : someHealthy ? 200 : 503;

    const mem = process.memoryUsage();

    return reply.code(statusCode).send({
      status,
      uptime_seconds: Math.floor(process.uptime()),
      memory: {
        heap_used_mb: Math.round(mem.heapUsed / 1024 / 1024),
        heap_total_mb: Math.round(mem.heapTotal / 1024 / 1024),
        rss_mb: Math.round(mem.rss / 1024 / 1024),
      },
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe (for k8s / load balancer)
  fastify.get('/ready', async (_request, reply) => {
    if (isShuttingDown) {
      return reply.code(503).send({ ready: false });
    }
    return reply.code(200).send({ ready: true });
  });
}

/**
 * Register SIGTERM/SIGINT graceful shutdown handler.
 */
export function registerGracefulShutdown(
  fastify: FastifyInstance,
  deps: {
    pool?: any;
    redis?: any;
    closeWorkers?: () => Promise<void>;
  },
) {
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`[SHUTDOWN] Received ${signal}. Starting graceful shutdown...`);

    // Step 1: Stop accepting new connections (health returns 503)
    console.log('[SHUTDOWN] Health endpoint now returns 503 (draining)');

    // Step 2: Wait for in-flight requests (10s max)
    console.log('[SHUTDOWN] Waiting 10s for in-flight requests...');
    await new Promise(resolve => setTimeout(resolve, 10000));

    // Step 3: Close BullMQ workers
    if (deps.closeWorkers) {
      console.log('[SHUTDOWN] Closing worker queues...');
      try {
        await deps.closeWorkers();
      } catch (err) {
        console.error('[SHUTDOWN] Error closing workers:', err);
      }
    }

    // Step 4: Close database pool
    if (deps.pool) {
      console.log('[SHUTDOWN] Closing database pool...');
      try {
        await deps.pool.end();
      } catch (err) {
        console.error('[SHUTDOWN] Error closing pool:', err);
      }
    }

    // Step 5: Close Redis
    if (deps.redis) {
      console.log('[SHUTDOWN] Closing Redis...');
      try {
        await deps.redis.quit();
      } catch (err) {
        console.error('[SHUTDOWN] Error closing Redis:', err);
      }
    }

    // Step 6: Close Fastify
    console.log('[SHUTDOWN] Closing Fastify server...');
    try {
      await fastify.close();
    } catch (err) {
      console.error('[SHUTDOWN] Error closing Fastify:', err);
    }

    console.log('[SHUTDOWN] Graceful shutdown complete.');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
