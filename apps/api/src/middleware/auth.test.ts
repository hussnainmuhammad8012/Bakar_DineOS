import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { blockToken, registerAuthMiddleware } from './auth.ts';
import * as authPkg from '@pos/auth';
import * as redisModule from '../redis.ts';

// Mock the @pos/auth module
vi.mock('@pos/auth', () => ({
  verifyAccessToken: vi.fn(),
}));

// Mock the redis module
vi.mock('../redis.ts', () => ({
  getRedis: vi.fn(),
}));

describe('Auth Middleware', () => {
  let server: any;

  beforeEach(() => {
    server = Fastify();
    registerAuthMiddleware(server);
    
    // Add a protected test route
    server.get('/protected', async (request: any, reply: any) => {
      return { user: request.authUser };
    });

    // Add a public test route
    server.get('/api/v1/auth/login', async () => {
      return { public: true };
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('allows public routes without token', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/auth/login'
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload)).toEqual({ public: true });
  });

  it('returns 401 when missing Authorization header on protected routes', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/protected'
    });

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.payload).error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 when token verification fails', async () => {
    vi.mocked(authPkg.verifyAccessToken).mockImplementation(() => {
      throw new Error('Invalid signature');
    });

    const response = await server.inject({
      method: 'GET',
      url: '/protected',
      headers: {
        authorization: 'Bearer invalid_token'
      }
    });

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.payload).error.code).toBe('TOKEN_INVALID');
  });

  it('returns 401 when outlet_scope claim is missing', async () => {
    vi.mocked(authPkg.verifyAccessToken).mockReturnValue({
      sub: 'user123',
      tenant_id: 'tenant123',
      jti: 'jti123',
      ctx: 'dashboard',
      token_type: 'access',
      // outlet_scope is missing intentionally
    } as any);

    const response = await server.inject({
      method: 'GET',
      url: '/protected',
      headers: {
        authorization: 'Bearer valid_token_without_scope'
      }
    });

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.payload).error.code).toBe('TOKEN_MISSING_CLAIMS');
  });

  it('populates authUser when token is fully valid', async () => {
    vi.mocked(authPkg.verifyAccessToken).mockReturnValue({
      sub: 'user123',
      tenant_id: 'tenant123',
      outlet_scope: ['00000000-0000-4000-8000-000000000001'],
      role_keys: ['admin'],
      jti: 'jti123',
      ctx: 'dashboard',
      token_type: 'access',
    } as any);

    const mockRedisExists = vi.fn().mockResolvedValue(0); // 0 means not in blocklist
    vi.mocked(redisModule.getRedis).mockReturnValue({
      exists: mockRedisExists
    } as any);

    const response = await server.inject({
      method: 'GET',
      url: '/protected',
      headers: {
        authorization: 'Bearer fully_valid_token'
      }
    });

    expect(response.statusCode).toBe(200);
    const parsed = JSON.parse(response.payload);
    expect(parsed.user.id).toBe('user123');
    expect(parsed.user.tenantId).toBe('tenant123');
    expect(parsed.user.outletScope).toEqual(['00000000-0000-4000-8000-000000000001']);
    expect(mockRedisExists).toHaveBeenCalledWith('jwt:blocklist:jti123');
  });

  it('rejects with 401 when token is revoked (in Redis blocklist)', async () => {
    vi.mocked(authPkg.verifyAccessToken).mockReturnValue({
      sub: 'user123',
      tenant_id: 'tenant123',
      outlet_scope: ['00000000-0000-4000-8000-000000000001'],
      role_keys: ['admin'],
      jti: 'jti123',
      ctx: 'dashboard',
      token_type: 'access',
    } as any);

    const mockRedisExists = vi.fn().mockResolvedValue(1); // 1 means blocked
    vi.mocked(redisModule.getRedis).mockReturnValue({
      exists: mockRedisExists
    } as any);

    const response = await server.inject({
      method: 'GET',
      url: '/protected',
      headers: {
        authorization: 'Bearer blocked_token'
      }
    });

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.payload).error.code).toBe('TOKEN_REVOKED');
  });

  it('atomically consumes a refresh token only once', async () => {
    const mockRedisSet = vi.fn().mockResolvedValue('OK');
    vi.mocked(redisModule.getRedis).mockReturnValue({
      set: mockRedisSet,
    } as any);

    await expect(blockToken('refresh-jti', 120)).resolves.toBe(true);
    expect(mockRedisSet).toHaveBeenCalledWith(
      'jwt:blocklist:refresh-jti',
      '1',
      'EX',
      120,
      'NX',
    );
  });

  it('rejects refresh-token consumption when another request already won', async () => {
    const mockRedisSet = vi.fn().mockResolvedValue(null);
    vi.mocked(redisModule.getRedis).mockReturnValue({
      set: mockRedisSet,
    } as any);

    await expect(blockToken('refresh-jti', 120)).resolves.toBe(false);
  });
});
