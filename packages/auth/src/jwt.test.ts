import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signAccessToken, verifyAccessToken, signOverrideToken } from './jwt.ts';
import jwt from 'jsonwebtoken';

describe('JWT Utils', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.JWT_SECRET_POS = 'pos-secret';
    process.env.JWT_SECRET_DASHBOARD = 'dash-secret';
    process.env.JWT_SECRET_SUPERADMIN = 'super-secret';
  });

  afterEach(() => {
    delete process.env.JWT_SECRET_POS;
    delete process.env.JWT_SECRET_DASHBOARD;
    delete process.env.JWT_SECRET_SUPERADMIN;
    delete process.env.JWT_SECRET;
  });

  it('signs and verifies a token successfully for POS context', () => {
    const token = signAccessToken({
      ctx: 'pos',
      payload: { sub: 'device-123' },
      expiresIn: '1h'
    });

    const verified = verifyAccessToken(token, 'pos');
    expect(verified.sub).toBe('device-123');
    expect(verified.ctx).toBe('pos');
    expect(verified.aud).toBe('pos');
    expect(verified.token_type).toBe('access');
  });

  it('signs and verifies a token successfully for Dashboard context', () => {
    const token = signAccessToken({
      ctx: 'dashboard',
      payload: { sub: 'user-456' }
    });

    const verified = verifyAccessToken(token, 'dashboard');
    expect(verified.sub).toBe('user-456');
    expect(verified.ctx).toBe('dashboard');
  });

  it('fails verification if token context does not match expected context', () => {
    const token = signAccessToken({
      ctx: 'pos',
      payload: { sub: 'device-123' }
    });

    // Attempt to verify a POS token on a Dashboard endpoint
    expect(() => verifyAccessToken(token, 'dashboard')).toThrowError(/TOKEN_CTX_MISMATCH/);
  });

  it('fails verification if wrong secret was used', () => {
    const token = signAccessToken({
      ctx: 'pos',
      payload: { sub: 'device-123' }
    });

    // Change the POS secret so verification fails
    process.env.JWT_SECRET_POS = 'different-secret';

    expect(() => verifyAccessToken(token, 'pos')).toThrowError(/TOKEN_INVALID/);
  });

  it('throws an error if signing without a valid sub string', () => {
    expect(() => signAccessToken({
      ctx: 'pos',
      payload: { sub: '' }
    })).toThrowError(/must be a non-empty string/);
  });

  it('falls back to JWT_SECRET if context-specific secret is not defined', () => {
    delete process.env.JWT_SECRET_POS;
    process.env.JWT_SECRET = 'fallback-secret';

    const token = signAccessToken({
      ctx: 'pos',
      payload: { sub: 'device-123' }
    });

    const verified = verifyAccessToken(token, 'pos');
    expect(verified.sub).toBe('device-123');
  });

  it('signs an override token with correct purpose and claims', () => {
    const overrideToken = signOverrideToken({
      requesterId: 'user-1',
      approverId: 'manager-2',
      permissionKey: 'void',
      jti: 'jti-123',
      expiresAt: '2050-01-01'
    });

    const decoded = jwt.decode(overrideToken) as any;
    expect(decoded.purpose).toBe('pin_override');
    expect(decoded.sub).toBe('user-1');
    expect(decoded.approver_id).toBe('manager-2');
    expect(decoded.permission_key).toBe('void');
  });
});
