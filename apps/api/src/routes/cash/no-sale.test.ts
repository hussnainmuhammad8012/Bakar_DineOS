import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerCashNoSaleRoutes } from './no-sale.ts';
import * as dbClient from '@pos/db/client';
import * as auditModule from '../../middleware/audit-write.ts';

vi.mock('@pos/db/client', () => ({
  getPool: vi.fn(),
}));
vi.mock('../../middleware/audit-write.ts', () => ({
  auditWrite: vi.fn(),
}));

describe('Cash No-Sale Route', () => {
  let server: any;
  let mockQuery: ReturnType<typeof vi.fn>;
  let mockRelease: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    server = Fastify();

    mockQuery = vi.fn();
    mockRelease = vi.fn();

    vi.mocked(dbClient.getPool).mockReturnValue({
      connect: vi.fn().mockResolvedValue({
        query: mockQuery,
        release: mockRelease
      })
    } as any);

    server.addHook('onRequest', async (req: any) => {
      req.authUser = { id: 'user-123', tenantId: 'tenant-123' };
    });

    await server.register(registerCashNoSaleRoutes);
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('rejects if session is not found', async () => {
    mockQuery.mockResolvedValueOnce({}); // BEGIN
    mockQuery.mockResolvedValueOnce({ rows: [] }); // session query
    mockQuery.mockResolvedValueOnce({}); // ROLLBACK

    const response = await server.inject({
      method: 'POST',
      url: '/no-sale',
      payload: {
        session_id: '123e4567-e89b-12d3-a456-426614174000',
        register_id: '123e4567-e89b-12d3-a456-426614174001',
        reason: 'Change'
      }
    });

    if (response.statusCode === 500) {
      console.log('500 ERROR PAYLOAD:', response.payload);
    }
    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.payload).error.code).toBe('SESSION_NOT_FOUND');
    expect(mockQuery).toHaveBeenCalledWith('ROLLBACK');
    expect(mockRelease).toHaveBeenCalled();
  });

  it('rejects if session is already closed', async () => {
    mockQuery.mockResolvedValueOnce({}); // BEGIN
    mockQuery.mockResolvedValueOnce({ rows: [{ closed_at: new Date() }] }); // session query
    mockQuery.mockResolvedValueOnce({}); // ROLLBACK

    const response = await server.inject({
      method: 'POST',
      url: '/no-sale',
      payload: {
        session_id: '123e4567-e89b-12d3-a456-426614174000',
        register_id: '123e4567-e89b-12d3-a456-426614174001'
      }
    });

    expect(response.statusCode).toBe(422);
    expect(JSON.parse(response.payload).error.code).toBe('SESSION_CLOSED');
  });

  it('rejects if no-sale rate limit is exceeded', async () => {
    // Limit is 3, we return 3
    mockQuery.mockResolvedValueOnce({}); // BEGIN
    mockQuery.mockResolvedValueOnce({ rows: [{ no_sale_count: 3 }] }); // session query
    mockQuery.mockResolvedValueOnce({}); // ROLLBACK

    const response = await server.inject({
      method: 'POST',
      url: '/no-sale',
      payload: {
        session_id: '123e4567-e89b-12d3-a456-426614174000',
        register_id: '123e4567-e89b-12d3-a456-426614174001'
      }
    });

    expect(response.statusCode).toBe(429);
    expect(JSON.parse(response.payload).error.code).toBe('NO_SALE_RATE_LIMIT');
  });

  it('successfully records no-sale and audits it', async () => {
    mockQuery.mockResolvedValueOnce({}); // BEGIN
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 'session-123', outlet_id: 'outlet-123', no_sale_count: 1 }] }); // session
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 'movement-123', amount_pkr: 0 }] }); // movement insert
    mockQuery.mockResolvedValueOnce({}); // update session
    mockQuery.mockResolvedValueOnce({}); // COMMIT

    const response = await server.inject({
      method: 'POST',
      url: '/no-sale',
      payload: {
        session_id: '123e4567-e89b-12d3-a456-426614174000',
        register_id: '123e4567-e89b-12d3-a456-426614174001',
        reason: 'Got change'
      }
    });

    expect(response.statusCode).toBe(201);
    expect(JSON.parse(response.payload).data.id).toBe('movement-123');

    // Verify audit
    expect(auditModule.auditWrite).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'cash:no_sale',
        resource_id: 'movement-123',
        after_state: expect.objectContaining({
          no_sale_count: 2,
          reason: 'Got change'
        })
      })
    );
  });
});
