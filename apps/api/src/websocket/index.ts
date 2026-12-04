/**
 * Socket.io event system.
 *
 * Socket identity is derived exclusively from a cryptographically verified
 * DineOS JWT. Client-supplied tenant/user/role identifiers are never trusted.
 */
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { logger } from '@pos/logger';
import fastifySocketIO from 'fastify-socket.io';
import type { FastifyPluginAsync } from 'fastify';
import { getDb, sql } from '@pos/db/client';
import jwt from 'jsonwebtoken';
import { verifyAccessToken, type JwtContext } from '@pos/auth';
import { isTokenBlocked } from '../middleware/auth.ts';

interface SocketData {
  user_id: string;
  tenant_id: string;
  role: string;
  context: JwtContext;
  outlet_id?: string;
  outlet_ids: string[] | null;
  device_id?: string;
}

export async function authenticateSocket(
  auth: Record<string, unknown>,
  isRevoked: (jti: string) => Promise<boolean> = isTokenBlocked,
): Promise<SocketData> {
  const token = auth.token;
  if (typeof token !== 'string' || !token) {
    throw new Error('Authentication Error: Missing access token');
  }

  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === 'string') {
    throw new Error('Authentication Error: Invalid token');
  }

  const context = decoded.ctx ?? decoded.aud;
  if (
    context !== 'dashboard' &&
    context !== 'pos' &&
    context !== 'superadmin'
  ) {
    throw new Error('Authentication Error: Unknown token context');
  }

  const claims = verifyAccessToken(token, context);
  if (claims.token_type === 'refresh') {
    throw new Error('Authentication Error: Refresh tokens cannot open sockets');
  }
  if (context === 'dashboard' && claims.token_type !== 'access') {
    throw new Error('Authentication Error: A dashboard access token is required');
  }
  if (typeof claims.jti !== 'string' || !claims.jti) {
    throw new Error('Authentication Error: Missing token identifier');
  }
  if (await isRevoked(claims.jti)) {
    throw new Error('Authentication Error: Token has been revoked');
  }

  const userId = claims.sub;
  const tenantId = claims.tenant_id;
  const roleKeys = Array.isArray(claims.role_keys)
    ? claims.role_keys.filter((role): role is string => typeof role === 'string')
    : [];
  const role = roleKeys[0] ??
    (typeof claims.role === 'string' ? claims.role : '');

  if (typeof userId !== 'string' || !userId) {
    throw new Error('Authentication Error: Missing subject');
  }
  if (context !== 'superadmin' && (typeof tenantId !== 'string' || !tenantId)) {
    throw new Error('Authentication Error: Missing tenant claim');
  }
  if (context === 'dashboard' && roleKeys.length === 0) {
    throw new Error('Authentication Error: Missing dashboard roles');
  }

  const rawScope = claims.outlet_scope;
  const validOutletIds = (value: unknown): value is string[] =>
    Array.isArray(value) &&
    value.every(
      (outletId) =>
        typeof outletId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(outletId),
    );

  if (
    context === 'dashboard' &&
    rawScope !== 'all' &&
    !validOutletIds(rawScope)
  ) {
    throw new Error('Authentication Error: Missing or invalid dashboard outlet scope');
  }

  let outletIds: string[] | null;
  if (rawScope === 'all') {
    outletIds = null;
  } else if (validOutletIds(rawScope)) {
    outletIds = rawScope;
  } else if (typeof claims.outlet_id === 'string') {
    outletIds = [claims.outlet_id];
  } else if (context === 'superadmin') {
    outletIds = null;
  } else {
    throw new Error('Authentication Error: Missing outlet scope');
  }

  const outletId =
    typeof claims.outlet_id === 'string'
      ? claims.outlet_id
      : outletIds?.length === 1
        ? outletIds[0]
        : undefined;

  return {
    user_id: userId,
    tenant_id: typeof tenantId === 'string' ? tenantId : '',
    role: role || (context === 'superadmin' ? 'superadmin' : 'staff'),
    context,
    ...(outletId !== undefined ? { outlet_id: outletId } : {}),
    outlet_ids: outletIds,
    ...(typeof claims.device_id === 'string'
      ? { device_id: claims.device_id }
      : {}),
  };
}

export const websocketPlugin: FastifyPluginAsync = async (fastify) => {
  const redisUrl = process.env['REDIS_URL'] || 'redis://localhost:6379';
  const pubClient = new Redis(redisUrl, {
    retryStrategy: (times) => Math.min(times * 100, 30_000),
  });
  pubClient.on('error', (err) =>
    logger.error({ err }, 'Redis connection error (pubClient)'),
  );
  const subClient = pubClient.duplicate();
  subClient.on('error', (err) =>
    logger.error({ err }, 'Redis connection error (subClient)'),
  );

  await fastify.register(fastifySocketIO, {
    path: '/ws/',
    cors: {
      origin: process.env['FRONTEND_URL'] || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    adapter: createAdapter(pubClient, subClient),
  });

  const io: Server = (fastify as any).io;

  io.use(async (socket, next) => {
    try {
      socket.data = await authenticateSocket(
        socket.handshake.auth as Record<string, unknown>,
      );
      next();
    } catch (err) {
      logger.warn(
        { err, socket_id: socket.id },
        'Rejected unauthenticated websocket connection',
      );
      next(new Error('Authentication Error'));
    }
  });

  io.on('connection', (socket) => {
    const data = socket.data as SocketData;
    logger.info(
      { socket_id: socket.id, user: data.user_id, context: data.context },
      'WebSocket connected',
    );

    if (data.context === 'superadmin') {
      socket.join('ns:superadmin');
    } else {
      // Tenant-wide events are only visible to users explicitly granted all
      // outlets. Outlet-scoped users join only their assigned outlet rooms.
      if (data.outlet_ids === null) {
        socket.join(`ns:tenant:${data.tenant_id}`);
      } else {
        for (const outletId of data.outlet_ids) {
          socket.join(`ns:outlet:${outletId}`);
        }
      }
    }

    if (data.outlet_id && data.context !== 'superadmin') {
      if (socket.handshake.query.clientType === 'kds') {
        socket.join(`ns:kds:${data.outlet_id}`);
      }
      if (data.device_id && socket.handshake.query.clientType === 'pos') {
        socket.join(`ns:pos:${data.outlet_id}:${data.device_id}`);
      }
    }

    socket.on('kds:bump', async (payload: { ticket_id: string; status: string }) => {
      const { tenant_id, outlet_id, context } = data;
      if (!outlet_id || !['pos', 'dashboard'].includes(context)) return;
      try {
        const db = getDb();
        await db.execute(sql`
          UPDATE orders SET kds_status = ${payload.status}, updated_at = now()
          WHERE id = ${payload.ticket_id}
            AND tenant_id = ${tenant_id}
            AND outlet_id = ${outlet_id}
        `);
        io.to(`ns:outlet:${outlet_id}`).emit('order:updated', {
          id: payload.ticket_id,
          status: payload.status,
        });
        logger.info({ ticket_id: payload.ticket_id, status: payload.status }, 'KDS bump');
      } catch (err) {
        logger.error({ err }, 'KDS bump failed');
      }
    });

    socket.on('kds:complete', async (payload: { ticket_id: string }) => {
      const { tenant_id, outlet_id, context } = data;
      if (!outlet_id || !['pos', 'dashboard'].includes(context)) return;
      try {
        const db = getDb();
        await db.execute(sql`
          UPDATE orders SET kds_status = 'served', updated_at = now()
          WHERE id = ${payload.ticket_id}
            AND tenant_id = ${tenant_id}
            AND outlet_id = ${outlet_id}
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
