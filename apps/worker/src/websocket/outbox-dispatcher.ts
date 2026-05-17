/**
 * apps/worker/src/websocket/outbox-dispatcher.ts
 *
 * Part 16 — WebSocket Event System (Background Dispatcher)
 * Polls the event_outbox table and emits events to Socket.io via Redis Adapter.
 */
import { Emitter } from '@socket.io/redis-emitter';
import Redis from 'ioredis';
import pg from 'pg';
import { logger } from '@pos/logger';
import type { WsEventEnvelope } from '@pos/websocket-events';

const redisUrl = process.env['REDIS_URL'] || 'redis://localhost:6379';
const redisClient = new Redis(redisUrl, { retryStrategy: (times) => Math.min(times * 100, 30_000) });
redisClient.on('error', (err) => logger.error({ err }, 'Redis connection error (worker)'));
const emitter = new Emitter(redisClient);

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 5 });

// In a robust production environment, this would use Postgres LISTEN/NOTIFY or 
// a robust message broker. For this architecture, a fast polling loop 
// combined with FOR UPDATE SKIP LOCKED is highly effective and simple.
export const startOutboxDispatcher = () => {
  logger.info('WebSocket Outbox Dispatcher started');

  setInterval(async () => {
    try {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        
        // Fetch up to 100 pending events, locking them
        const { rows } = await client.query(`
          SELECT id, tenant_id, outlet_id, topic, payload, created_at
          FROM event_outbox
          WHERE status = 'pending'
          ORDER BY created_at ASC
          LIMIT 100
          FOR UPDATE SKIP LOCKED
        `);

        if (rows.length === 0) return;

        const idsProcessed: string[] = [];
        const idsFailed: string[] = [];

        for (const row of rows) {
          try {
            // Build the envelope
            const envelope: WsEventEnvelope = {
              id: row.id,
              type: row.topic,
              emitted_at: row.created_at.toISOString(),
              version: 1,
              tenant_id: row.tenant_id,
              outlet_id: row.outlet_id,
              payload: row.payload,
            };

            // Determine target room(s)
            // If outlet_id exists, broadcast to outlet namespace. 
            // Otherwise broadcast to entire tenant namespace.
            if (row.outlet_id) {
              emitter.to(`ns:outlet:${row.outlet_id}`).emit(row.topic, envelope);
            } else {
              emitter.to(`ns:tenant:${row.tenant_id}`).emit(row.topic, envelope);
            }

            idsProcessed.push(row.id);
          } catch (err: any) {
            logger.error({ err, event_id: row.id }, 'Failed to dispatch WS event');
            idsFailed.push(row.id);
          }
        }

        // Update status
        if (idsProcessed.length > 0) {
          await client.query(`
            UPDATE event_outbox
            SET status = 'processed', processed_at = now()
            WHERE id = ANY($1)
          `, [idsProcessed]);
        }

        if (idsFailed.length > 0) {
          await client.query(`
            UPDATE event_outbox
            SET status = 'failed', error_text = 'Failed to emit via Redis'
            WHERE id = ANY($1)
          `, [idsFailed]);
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      logger.error({ err }, 'Error in WebSocket outbox polling loop');
    }
  }, 1000); // Poll every 1 second
};
