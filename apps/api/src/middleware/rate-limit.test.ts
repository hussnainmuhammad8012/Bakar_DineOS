import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerRateLimiting } from './rate-limit.ts';
import * as redisModule from '../redis.ts';

// Mock Redis
vi.mock('../redis.ts', () => ({
  getRedis: vi.fn(),
}));

describe('Rate Limit Middleware', () => {
  let server: any;
  let mockEval: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    server = Fastify();
    
    mockEval = vi.fn().mockResolvedValue([1, 60000]); // [count, pttl]
    
    vi.mocked(redisModule.getRedis).mockReturnValue({
      eval: mockEval
    } as any);

    server.addHook('onRequest', async (req: any) => {
      if (req.url === '/api/v1/tenant-route') {
        req.authUser = { tenantId: 'tenant-123' };
      }
    });

    await registerRateLimiting(server);

    server.get('/api/v1/auth/login', async () => ({ success: true }));
    server.post('/api/v1/business', async () => ({ success: true }));
    server.get('/api/v1/business', async () => ({ success: true }));
    server.post('/api/v1/sync/push', async () => ({ success: true }));

    server.get('/api/v1/tenant-route', async () => ({ success: true }));
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('allows request when under the limit and sets headers', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business',
      remoteAddress: '192.168.1.1'
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-ratelimit-limit']).toBe('100'); // read limit
    expect(response.headers['x-ratelimit-remaining']).toBe('99');
    expect(mockEval).toHaveBeenCalledTimes(1);
    expect(mockEval.mock.calls[0]?.[2]).toBe('rlflx:read:192.168.1.1');
  });

  it('blocks request when over the auth limit', async () => {
    // Auth limit is 5. We simulate returning 6.
    mockEval.mockResolvedValue([6, 30000]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/auth/login',
      remoteAddress: '192.168.1.1'
    });

    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toBe('30');
    expect(JSON.parse(response.payload).error).toBe('rate_limit_exceeded');
    expect(mockEval.mock.calls[0]?.[2]).toBe('rlflx:auth:192.168.1.1');
  });

  it('differentiates between read and write limits', async () => {
    const responseGet = await server.inject({
      method: 'GET',
      url: '/api/v1/business',
      remoteAddress: '192.168.1.1'
    });
    expect(responseGet.headers['x-ratelimit-limit']).toBe('100');

    const responsePost = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      remoteAddress: '192.168.1.1'
    });
    expect(responsePost.headers['x-ratelimit-limit']).toBe('30');
  });

  it('blocks request when tenant aggregate limit is exceeded', async () => {
    // Mock the first call (IP limit) to pass (count 1), and second call (Tenant limit) to fail (count 1001)
    mockEval
      .mockResolvedValueOnce([1, 60000]) // IP limit passes
      .mockResolvedValueOnce([1001, 45000]); // Tenant limit fails

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/tenant-route',
      remoteAddress: '192.168.1.1'
    });

    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toBe('45');
    expect(JSON.parse(response.payload).error).toBe('tenant_rate_limit_exceeded');
    
    expect(mockEval).toHaveBeenCalledTimes(2);
    expect(mockEval.mock.calls[0]?.[2]).toBe('rlflx:read:192.168.1.1');
    expect(mockEval.mock.calls[1]?.[2]).toBe('rlflx:tenant:tenant-123');
  });

  it('uses x-device-id for sync push rate limit', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/sync/push',
      remoteAddress: '192.168.1.1',
      headers: {
        'x-device-id': 'device-abc'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-ratelimit-limit']).toBe('60');
    expect(mockEval.mock.calls[0]?.[2]).toBe('rlflx:sync:device-abc');
  });
});
