import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerSelfApprovalGuard, emitSelfApprovalBlockedAudit } from './self-approval-guard.ts';
import * as authPkg from '@pos/auth';

// Mock the audit write and route flags since they try to hit DB
vi.mock('./audit-write.ts', () => ({
  auditWrite: vi.fn(),
}));
vi.mock('../services/auditor-flag-router.ts', () => ({
  routeAuditorPriorityFlags: vi.fn(),
}));
vi.mock('@pos/db/client', () => ({
  withTenant: vi.fn((tid, uid, role, scope, fn) => fn({})),
}));

vi.mock('@pos/auth', () => ({
  isSelfApprovalGuardEnabled: vi.fn(),
}));

describe('Self Approval Guard Middleware', () => {
  let server: any;

  beforeEach(() => {
    server = Fastify();
    vi.mocked(authPkg.isSelfApprovalGuardEnabled).mockReturnValue(true);

    server.addHook('onRequest', async (req: any) => {
      req.authUser = { 
        id: 'user-123', 
        tenantId: 'tenant-123',
        roleKeys: ['cashier'],
        outletScope: ['all']
      };
    });

    registerSelfApprovalGuard(server);

    server.post('/api/v1/business', {
      config: { enforceSelfApprovalGuard: true }
    }, async () => ({ ok: true }));

    server.post('/api/v1/unguarded', async () => ({ ok: true }));
  });

  afterEach(() => {
    vi.resetAllMocks();
    server.close();
  });

  it('allows request when approved_by is different user', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      payload: { approved_by: 'manager-456' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('blocks request when approved_by is same as auth user', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      payload: { approved_by: 'user-123' } // same as req.authUser.id
    });

    expect(response.statusCode).toBe(403);
    expect(JSON.parse(response.payload).error.code).toBe('SELF_APPROVAL_FORBIDDEN');
  });

  it('allows request if guard feature flag is disabled', async () => {
    vi.mocked(authPkg.isSelfApprovalGuardEnabled).mockReturnValue(false);

    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/business',
      payload: { approved_by: 'user-123' }
    });

    expect(response.statusCode).toBe(200);
  });

  it('skips validation if route config does not enforce it', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/unguarded',
      payload: { approved_by: 'user-123' }
    });

    expect(response.statusCode).toBe(200);
  });
});
