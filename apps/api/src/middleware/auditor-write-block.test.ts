import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerAuditorWriteBlock } from './auditor-write-block.ts';
import * as authPkg from '@pos/auth';

vi.mock('@pos/auth', () => ({
  isAuditorWriteBlockEnabled: vi.fn(),
}));

describe('Auditor Write Block Middleware', () => {
  let server: any;

  beforeEach(() => {
    server = Fastify();
    
    vi.mocked(authPkg.isAuditorWriteBlockEnabled).mockReturnValue(true);

    server.addHook('onRequest', async (req: any) => {
      // Setup mock authUser
      const role = req.headers['x-role'];
      if (role) {
        req.authUser = { roleKeys: [role] };
      }
    });

    registerAuditorWriteBlock(server);

    // Mock routes
    server.get('/api/v1/business', async () => ({ ok: true }));
    server.post('/api/v1/business', async () => ({ ok: true }));
    server.post('/api/v1/audit-flags', async () => ({ ok: true }));
    server.post('/api/superadmin/action', async () => ({ ok: true }));
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('allows non-auditor to perform writes', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      headers: { 'x-role': 'manager' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('allows auditor to perform reads', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business',
      headers: { 'x-role': 'auditor' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('blocks auditor from performing writes', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      headers: { 'x-role': 'auditor' }
    });

    expect(response.statusCode).toBe(403);
    expect(JSON.parse(response.payload).error.code).toBe('AUDITOR_READ_ONLY');
  });

  it('allows auditor to perform POST on /api/v1/audit-flags', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/audit-flags',
      headers: { 'x-role': 'auditor' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('skips check if feature flag is disabled', async () => {
    vi.mocked(authPkg.isAuditorWriteBlockEnabled).mockReturnValue(false);

    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      headers: { 'x-role': 'auditor' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('skips check on superadmin paths', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/superadmin/action',
      headers: { 'x-role': 'auditor' }
    });

    expect(response.statusCode).toBe(200);
  });
});
