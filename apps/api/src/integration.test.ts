import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildServer } from './server.ts';
import * as dbClient from '@pos/db/client';

// Mock DB client to avoid needing a real PG instance for basic integration test
vi.mock('@pos/db/client', async (importOriginal) => {
  const actual = await importOriginal() as any;
  return {
    ...actual,
    getPool: vi.fn().mockReturnValue({
      query: vi.fn().mockResolvedValue({ rows: [] }),
      connect: vi.fn().mockResolvedValue({
        query: vi.fn().mockResolvedValue({ rows: [] }),
        release: vi.fn(),
      }),
      end: vi.fn()
    }),
    withTenant: vi.fn((tid, uid, role, scope, fn) => fn({}))
  };
});

// Mock Redis client to avoid needing a real Redis instance
vi.mock('./redis.ts', () => ({
  getRedis: vi.fn().mockReturnValue({
    ping: vi.fn().mockRejectedValue(new Error('Mocked Redis Offline')),
    eval: vi.fn().mockResolvedValue([1, 60000]),
    get: vi.fn().mockResolvedValue(null),
    setex: vi.fn(),
    on: vi.fn(),
    defineCommand: vi.fn(),
    rateLimit: vi.fn().mockImplementation((...args) => {
      const cb = args[args.length - 1];
      if (typeof cb === 'function') {
        cb(null, [1, 60000, false]);
      }
    }),
  }),
  closeRedis: vi.fn().mockResolvedValue(undefined)
}));

// Mock ioredis so the websocket plugin doesn't try to connect
vi.mock('ioredis', () => {
  const mockMethods = {
    on: vi.fn(),
    psubscribe: vi.fn(),
    punsubscribe: vi.fn(),
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  };
  const mockRedis = vi.fn().mockImplementation(() => ({
    ...mockMethods,
    duplicate: vi.fn().mockReturnValue(mockMethods),
  }));
  return { default: mockRedis };
});

describe('API Server Integration Tests', () => {
  let server: any;

  beforeAll(async () => {
    // Setup env vars required by server
    process.env.NODE_ENV = 'test';
    process.env.COOKIE_SIGNING_SECRET = 'this-is-a-32-character-secret-for-testing';
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_SECRET_POS = 'test-secret-pos';
    process.env.JWT_SECRET_DASHBOARD = 'test-secret-dash';
    process.env.JWT_SECRET_SUPERADMIN = 'test-secret-super';
    process.env.RATE_LIMIT_READ_PER_MIN = '1000';

    server = await buildServer();
  });

  afterAll(async () => {
    if (server) {
      await server.close();
    }
  });

  it('responds to liveness probe (/ready)', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/ready'
    });

    if (response.statusCode === 500) {
      console.log('500 ERROR:', response.payload);
    }
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload).status).toBe('ready');
  });

  it('responds to readiness probe (/health) with degraded status due to redis mock missing', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/health'
    });

    // We mocked DB but didn't properly mock redis ping, so it'll fail redis check -> 503 degraded
    expect(response.statusCode).toBe(503);
    const body = JSON.parse(response.payload);
    expect(body.status).toBe('degraded');
    expect(body.checks.db).toBe('ok');
    expect(body.checks.redis).toBe('error');
  });

  it('enforces security headers on API routes', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/ready'
    });

    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('blocks unauthenticated requests to protected endpoints', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/orders'
    });

    expect(response.statusCode).toBe(401);
  });
});
