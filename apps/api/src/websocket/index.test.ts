import { afterEach, describe, expect, it } from 'vitest';
import { signAccessToken } from '@pos/auth';
import { authenticateSocket } from './index.ts';

const originalDashboardSecret = process.env.JWT_SECRET_DASHBOARD;
const originalPosSecret = process.env.JWT_SECRET_POS;

afterEach(() => {
  if (originalDashboardSecret === undefined) delete process.env.JWT_SECRET_DASHBOARD;
  else process.env.JWT_SECRET_DASHBOARD = originalDashboardSecret;

  if (originalPosSecret === undefined) delete process.env.JWT_SECRET_POS;
  else process.env.JWT_SECRET_POS = originalPosSecret;
});

describe('authenticateSocket', () => {
  it('derives tenant, user, role and outlet scope from the verified JWT', async () => {
    process.env.JWT_SECRET_DASHBOARD = 'test-dashboard-secret-with-sufficient-entropy';

    const token = signAccessToken({
      ctx: 'dashboard',
      payload: {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        token_type: 'access',
        role_keys: ['outlet_manager'],
        outlet_scope: [
          '7b7a51ef-13f0-4c7c-9e64-2b16ac28c0a9',
          '7b7a51ef-13f0-4c7c-9e64-2b16ac28c0aa',
        ],
      },
      expiresIn: '1h',
    });

    const identity = await authenticateSocket({
      token,
      tenant_id: 'attacker-tenant',
      user_id: 'attacker-user',
      role: 'superadmin',
      outlet_id: 'attacker-outlet',
    }, async () => false);

    expect(identity).toMatchObject({
      user_id: 'user-1',
      tenant_id: 'tenant-1',
      role: 'outlet_manager',
      context: 'dashboard',
      outlet_ids: [
        '7b7a51ef-13f0-4c7c-9e64-2b16ac28c0a9',
        '7b7a51ef-13f0-4c7c-9e64-2b16ac28c0aa',
      ],
    });
    expect(identity.outlet_id).toBeUndefined();
  });

  it('rejects missing tokens and forged client identity fields', async () => {
    await expect(
      authenticateSocket({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        role: 'owner',
      }, async () => false),
    ).rejects.toThrow('Missing access token');
  });

  it('rejects refresh tokens for websocket connections', async () => {
    process.env.JWT_SECRET_DASHBOARD = 'test-dashboard-secret-with-sufficient-entropy';

    const token = signAccessToken({
      ctx: 'dashboard',
      payload: {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        role_keys: ['owner'],
        outlet_scope: 'all',
        token_type: 'refresh',
      },
      expiresIn: '1h',
    });

    await expect(authenticateSocket({ token }, async () => false)).rejects.toThrow(
      'Refresh tokens cannot open sockets',
    );
  });

  it('rejects a token whose signature does not match the configured context key', async () => {
    process.env.JWT_SECRET_DASHBOARD = 'correct-dashboard-secret';

    const token = signAccessToken({
      ctx: 'dashboard',
      payload: {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        token_type: 'access',
        role_keys: ['owner'],
        outlet_scope: 'all',
      },
      expiresIn: '1h',
    });

    process.env.JWT_SECRET_DASHBOARD = 'different-dashboard-secret';

    await expect(authenticateSocket({ token }, async () => false)).rejects.toThrow('TOKEN_INVALID');
  });
});

describe('websocket token revocation', () => {
  it('rejects a correctly signed token that has been revoked', async () => {
    process.env.JWT_SECRET_DASHBOARD = 'test-dashboard-secret-with-sufficient-entropy';

    const token = signAccessToken({
      ctx: 'dashboard',
      payload: {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        token_type: 'access',
        role_keys: ['owner'],
        outlet_scope: 'all',
      },
      expiresIn: '1h',
    });

    await expect(
      authenticateSocket({ token }, async () => true),
    ).rejects.toThrow('Token has been revoked');
  });
});
