import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Fastify from 'fastify';
import { registerSecurityHeaders } from './security-headers.ts';

describe('Security Headers Middleware', () => {
  let server: any;

  beforeEach(async () => {
    server = Fastify();
    await registerSecurityHeaders(server);
    
    server.get('/test', async () => ({ ok: true }));
  });

  afterEach(() => {
    server.close();
  });

  it('sets security headers on all responses', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/test'
    });

    expect(response.statusCode).toBe(200);
    
    expect(response.headers['content-security-policy']).toBe(
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.posplatform.pk; connect-src 'self' wss://api.posplatform.pk; frame-ancestors 'none'"
    );
    expect(response.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains; preload');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers['permissions-policy']).toBe('geolocation=(), microphone=(), camera=()');
  });
});
