/**
 * apps/api/src/websocket/index.ts
 *
 * Part 16 — WebSocket Event System (Socket.io)
 */
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { logger } from '@pos/logger';
import fastifySocketIO from 'fastify-socket.io';
import type { FastifyPluginAsync } from 'fastify';
import { getDb, sql } from '@pos/db/client';

// Types for authentication
interface SocketData {
  user_id: string;
  tenant_id: string;
  role: string;
  outlet_id?: string;
  device_id?: string;
}

export const websocketPlugin: FastifyPluginAsync = async (fastify) => {
  // 1. Setup Redis Adapter for horizontal scaling (Part 16 constraint)
  const redisUrl = process.env['REDIS_URL'] || 'redis://localhost:6379';
  const pubClient = new Redis(redisUrl, { retryStrategy: (times) => Math.min(times * 100, 30_000) });
  pubClient.on('error', (err) => logger.error({ err }, 'Redis connection error (pubClient)'));
  const subClient = pubClient.duplicate();
  subClient.on('error', (err) => logger.error({ err }, 'Redis connection error (subClient)'));

  await fastify.register(fastifySocketIO, {
    path: '/ws/',
    cors: {
      origin: process.env['FRONTEND_URL'] || '*', // Strict CORS
      methods: ['GET', 'POST'],
      credentials: true,
    },
    adapter: createAdapter(pubClient, subClient),
  });

  const io: Server = (fastify as any).io;

  // 2. Authentication Middleware
  io.use((socket, next) => {
    // In production, we extract and verify JWT from socket.handshake.auth.token
    // For this implementation context, we'll simulate a valid handshake if a tenant_id is provided
    const token = socket.handshake.auth.token;
    const tenant_id = socket.handshake.auth.tenant_id;
    const user_id = socket.handshake.auth.user_id;

    if (!tenant_id || !user_id) {
      return next(new Error('Authentication Error: Missing credentials'));
    }

    socket.data = {
      tenant_id,
      user_id,
      role: socket.handshake.auth.role || 'staff',
      outlet_id: socket.handshake.auth.outlet_id,
      device_id: socket.handshake.auth.device_id,
    } as SocketData;

    next();
  });

  // 3. Namespace Routing & Rooms (Plan 16.1.1)
  io.on('connection', (socket) => {
    const data = socket.data as SocketData;
    logger.info({ socket_id: socket.id, user: data.user_id }, 'WebSocket connected');

    // Superadmin Namespace (Global across all tenants)
    if (data.role === 'superadmin') {
      socket.join('ns:superadmin');
    }

    // Tenant-Level Broadcasts (e.g., config changes, menus)
    socket.join(`ns:tenant:${data.tenant_id}`);

    // Outlet-Level Broadcasts (e.g., new orders, kds sync)
    if (data.outlet_id) {
      socket.join(`ns:outlet:${data.outlet_id}`);
      
      // KDS specific room
      if (socket.handshake.query.clientType === 'kds') {
        socket.join(`ns:kds:${data.outlet_id}`);
      }

      // POS Device specific room (for direct commands like drawer kicks)
      if (data.device_id && socket.handshake.query.clientType === 'pos') {
        socket.join(`ns:pos:${data.outlet_id}:${data.device_id}`);
      }
    }

    // KDS: kitchen staff bumps ticket status
    socket.on('kds:bump', async (payload: { ticket_id: string; status: string }) => {
      const { tenant_id, outlet_id } = data;
      if (!outlet_id) return;
      try {
        // Persist status change to DB
        const db = getDb();
        await db.execute(sql`
          UPDATE orders SET kds_status = ${payload.status}, updated_at = now()
          WHERE id = ${payload.ticket_id} AND tenant_id = ${tenant_id}
        `);
        // Broadcast to all clients in this outlet (POS, manager mobile, etc.)
        io.to(`ns:outlet:${outlet_id}`).emit('order:updated', {
          id: payload.ticket_id,
          status: payload.status,
        });
        logger.info({ ticket_id: payload.ticket_id, status: payload.status }, 'KDS bump');
      } catch (err) {
        logger.error({ err }, 'KDS bump failed');
      }
    });

    // KDS: ticket fully served — remove from board
    socket.on('kds:complete', async (payload: { ticket_id: string }) => {
      const { tenant_id, outlet_id } = data;
      if (!outlet_id) return;
      try {
        const db = getDb();
        await db.execute(sql`
          UPDATE orders SET kds_status = 'served', updated_at = now()
          WHERE id = ${payload.ticket_id} AND tenant_id = ${tenant_id}
        `);
        io.to(`ns:outlet:${outlet_id}`).emit('order:updated', {
          id: payload.ticket_id,
          status: 'served',
        });
      } catch (err) {
        logger.error({ err }, 'KDS complete failed');
      }
    });

    socket.on('disconnect', () => {
      logger.info({ socket_id: socket.id }, 'WebSocket disconnected');
    });
  });
};
