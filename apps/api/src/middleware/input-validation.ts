/**
 * apps/api/src/middleware/input-validation.ts
 *
 * Part 13.2 — Input Validation Middleware
 *
 * - Maximum request size: 10 MB (sync push batches), 1 MB default.
 * - Strict JSON only: Content-Type check; reject text/plain smuggling.
 * - Strings sanitized: no NULL bytes, no Unicode bidi overrides (\u202E).
 */
import type { FastifyInstance } from 'fastify';

const MAX_BODY_SIZE_DEFAULT = 1_048_576;     // 1 MB
const MAX_BODY_SIZE_SYNC    = 10_485_760;    // 10 MB for sync push

// Unicode bidi override characters that can be used for spoofing
const BIDI_PATTERN = /[\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069]/g;

/**
 * Recursively sanitize all string values in an object.
 * Removes NULL bytes and bidi override characters.
 */
function sanitizeStrings(obj: unknown): unknown {
  if (typeof obj === 'string') {
    // Strip NULL bytes and bidi overrides
    return obj.replace(/\0/g, '').replace(BIDI_PATTERN, '');
  }
  if (Array.isArray(obj)) {
    return obj.map(sanitizeStrings);
  }
  if (obj && typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = sanitizeStrings(value);
    }
    return result;
  }
  return obj;
}

export async function registerInputValidation(server: FastifyInstance): Promise<void> {
  // Set body limit based on route
  server.addHook('onRequest', async (req, reply) => {
    const isSyncPush = req.url.startsWith('/api/v1/sync/push');
    const maxBodySize = isSyncPush ? MAX_BODY_SIZE_SYNC : MAX_BODY_SIZE_DEFAULT;

    // Check Content-Length header
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);
    if (contentLength > maxBodySize) {
      return reply.code(413).send({
        error: 'payload_too_large',
        message: `Request body exceeds ${maxBodySize / 1_048_576}MB limit`,
      });
    }

    // Strict JSON: reject non-JSON Content-Type on mutation endpoints
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const ct = req.headers['content-type'] || '';
      const isWebhook = req.url.includes('/webhooks/');

      // Webhooks may use various content types; skip check
      if (!isWebhook && !ct.includes('application/json') && contentLength > 0) {
        return reply.code(415).send({
          error: 'unsupported_media_type',
          message: 'Content-Type must be application/json',
        });
      }
    }
  });

  // Sanitize parsed body
  server.addHook('preHandler', async (req) => {
    if (req.body && typeof req.body === 'object') {
      (req as any).body = sanitizeStrings(req.body);
    }
  });
}
