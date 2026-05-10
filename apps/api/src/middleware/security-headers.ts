/**
 * apps/api/src/middleware/security-headers.ts
 *
 * Part 13.2 — XSS / Browser Hardening
 *
 * Sets CSP, HSTS, X-Frame-Options, and other security headers
 * on every response. Plan-mandated values:
 *   - CSP: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; ...
 *   - HSTS: max-age=31536000; includeSubDomains; preload
 *   - X-Frame-Options: DENY
 *   - X-Content-Type-Options: nosniff
 *   - Referrer-Policy: strict-origin-when-cross-origin
 *   - Permissions-Policy: geolocation=(), microphone=(), camera=()
 */
import type { FastifyInstance } from 'fastify';

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://cdn.posplatform.pk",
  "connect-src 'self' wss://api.posplatform.pk",
  "frame-ancestors 'none'",
].join('; ');

export async function registerSecurityHeaders(server: FastifyInstance): Promise<void> {
  server.addHook('onSend', async (_req, reply) => {
    reply.header('Content-Security-Policy', CSP);
    reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  });
}
