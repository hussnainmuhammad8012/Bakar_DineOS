import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Fastify from 'fastify';

describe('CORS Middleware', () => {
  let server: any;

  beforeEach(async () => {
    // We isolate the module to test env variables
    vi.resetModules();
    process.env.CORS_ADDITIONAL_ORIGINS = 'http://localhost:9999, http://custom.test';
    
    const { registerCors } = await import('./cors.ts');
    
    server = Fastify();
    await registerCors(server);
    
    server.get('/test', async () => ({ ok: true }));
    server.post('/test', async () => ({ ok: true }));
  });

  afterEach(() => {
    delete process.env.CORS_ADDITIONAL_ORIGINS;
    server.close();
  });

  it('allows production origins', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'https://app.posplatform.pk'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('https://app.posplatform.pk');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('allows default localhost development origins', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://localhost:5173'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('allows additional origins from env', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://custom.test'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://custom.test');
  });

  it('does not set CORS headers for unknown origins', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/test',
      headers: {
        origin: 'http://evil.com'
      }
    });

    expect(response.statusCode).toBe(200); // Request succeeds but browser blocks it because no CORS headers
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('responds to OPTIONS preflight with 204 and headers if origin is allowed', async () => {
    const response = await server.inject({
      method: 'OPTIONS',
      url: '/test',
      headers: {
        origin: 'https://app.posplatform.pk'
      }
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('https://app.posplatform.pk');
    expect(response.headers['access-control-allow-methods']).toBe('GET,POST,PUT,PATCH,DELETE,OPTIONS');
  });

  it('responds to OPTIONS preflight with 204 but no headers if origin is blocked', async () => {
    const response = await server.inject({
      method: 'OPTIONS',
      url: '/test',
      headers: {
        origin: 'http://evil.com'
      }
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
