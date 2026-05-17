import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerLicenseGate } from './license-gate.ts';
import * as featureFlagsModule from '@pos/feature-flags/server';

vi.mock('@pos/feature-flags/server', () => ({
  evaluateFeatureGate: vi.fn(),
  getTenantLicenseBlockReason: vi.fn(),
}));

describe('License Gate Middleware', () => {
  let server: any;
  let originalEnv: string | undefined;

  beforeEach(() => {
    server = Fastify();
    originalEnv = process.env.FF_LICENSE_GATE_MODE;

    server.addHook('onRequest', async (req: any) => {
      req.authUser = { tenantId: 'tenant-123' };
    });

    registerLicenseGate(server);

    server.get('/api/v1/business', {
      config: { license: { featureKey: 'inventory_management' } }
    }, async () => ({ success: true }));

    server.get('/api/v1/unguarded', async () => ({ success: true }));
    server.get('/api/superadmin/action', async () => ({ success: true }));
  });

  afterEach(() => {
    process.env.FF_LICENSE_GATE_MODE = originalEnv;
    vi.resetAllMocks();
    server.close();
  });

  it('allows request when mode is off', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'off';
    vi.mocked(featureFlagsModule.getTenantLicenseBlockReason).mockResolvedValue('expired');
    
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business'
    });

    expect(response.statusCode).toBe(200);
    expect(featureFlagsModule.getTenantLicenseBlockReason).not.toHaveBeenCalled();
  });

  it('allows request when license is active and feature is enabled in enforce mode', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'enforce';
    vi.mocked(featureFlagsModule.getTenantLicenseBlockReason).mockResolvedValue(null);
    vi.mocked(featureFlagsModule.evaluateFeatureGate).mockResolvedValue(true);

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business'
    });

    expect(response.statusCode).toBe(200);
    expect(featureFlagsModule.evaluateFeatureGate).toHaveBeenCalledWith('tenant-123', 'inventory_management');
  });

  it('blocks request when license is expired in enforce mode', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'enforce';
    vi.mocked(featureFlagsModule.getTenantLicenseBlockReason).mockResolvedValue('license_expired');

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business'
    });

    expect(response.statusCode).toBe(403);
    const body = JSON.parse(response.payload);
    expect(body.error.code).toBe('LICENSE_OR_FEATURE_DENIED');
    expect(body.error.reason).toBe('license_expired');
  });

  it('blocks request when feature is not enabled in enforce mode', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'enforce';
    vi.mocked(featureFlagsModule.getTenantLicenseBlockReason).mockResolvedValue(null);
    vi.mocked(featureFlagsModule.evaluateFeatureGate).mockResolvedValue(false);

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business'
    });

    expect(response.statusCode).toBe(403);
    const body = JSON.parse(response.payload);
    expect(body.error.code).toBe('LICENSE_OR_FEATURE_DENIED');
    expect(body.error.reason).toBe('feature_disabled:inventory_management');
  });

  it('allows request but logs when denied in log mode', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'log';
    vi.mocked(featureFlagsModule.getTenantLicenseBlockReason).mockResolvedValue('license_expired');

    // Mock fastify logger on request
    let logCalled = false;
    server.addHook('onRequest', async (req: any) => {
      req.log = { warn: () => { logCalled = true; } };
    });

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/business'
    });

    expect(response.statusCode).toBe(200);
    expect(logCalled).toBe(true);
  });

  it('skips routes without license config', async () => {
    process.env.FF_LICENSE_GATE_MODE = 'enforce';
    
    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/unguarded'
    });

    expect(response.statusCode).toBe(200);
    expect(featureFlagsModule.getTenantLicenseBlockReason).not.toHaveBeenCalled();
  });
});
