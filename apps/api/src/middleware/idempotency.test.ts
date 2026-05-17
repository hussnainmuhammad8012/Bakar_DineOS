import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { withIdempotency, getRedis } from './idempotency.ts';

// Mock Redis inside idempotency module
vi.mock('ioredis', () => {
  return {
    default: vi.fn().mockImplementation(() => {
      return {
        get: vi.fn(),
        setex: vi.fn(),
        on: vi.fn(),
      };
    })
  };
});

describe('Idempotency Middleware', () => {
  let server: any;
  let mockGet: ReturnType<typeof vi.fn>;
  let mockSetex: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    server = Fastify();
    
    // reset module state by re-instantiating redis or clearing mocks
    const redisInstance = getRedis() as any;
    mockGet = redisInstance.get = vi.fn();
    mockSetex = redisInstance.setex = vi.fn();

    server.post('/test', async (request: any, reply: any) => {
      // Mock auth user
      request.authUser = { tenantId: 'tenant-123' };

      return withIdempotency(request, reply, async () => {
        return { success: true, processed: true };
      });
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('skips cache when no idempotency key is provided', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/test'
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload).processed).toBe(true);
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockSetex).not.toHaveBeenCalled();
  });

  it('returns cached response when key exists', async () => {
    const cachedData = {
      statusCode: 201,
      body: { success: true, processed: false, cached: true }
    };
    mockGet.mockResolvedValueOnce(JSON.stringify(cachedData));

    const response = await server.inject({
      method: 'POST',
      url: '/test',
      headers: {
        'x-idempotency-key': 'key-123'
      }
    });

    expect(response.statusCode).toBe(201);
    expect(JSON.parse(response.payload).cached).toBe(true);
    expect(mockGet).toHaveBeenCalledWith('idempotency:tenant-123:key-123');
    expect(mockSetex).not.toHaveBeenCalled(); // Cache hit, shouldn't set again
  });

  it('processes and caches new requests with idempotency key', async () => {
    mockGet.mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'POST',
      url: '/test',
      headers: {
        'x-idempotency-key': 'key-456'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload).processed).toBe(true);
    expect(mockGet).toHaveBeenCalledWith('idempotency:tenant-123:key-456');
    expect(mockSetex).toHaveBeenCalledWith(
      'idempotency:tenant-123:key-456',
      86400, // 24 hours
      JSON.stringify({ statusCode: 200, body: { success: true, processed: true } })
    );
  });

  it('proceeds gracefully if redis fails on get', async () => {
    mockGet.mockRejectedValueOnce(new Error('Redis down'));

    const response = await server.inject({
      method: 'POST',
      url: '/test',
      headers: {
        'x-idempotency-key': 'key-789'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload).processed).toBe(true);
  });
});
