/**
 * B-036 — Webhook HMAC verification middleware
 *
 * Verifies HMAC signatures on incoming webhooks from:
 * - Foodpanda, Cheetay, Careem (delivery platforms)
 * - JazzCash, Easypaisa, SadaPay (payment providers)
 *
 * Each platform signs its payload with a shared secret. We recompute
 * the signature and reject requests that don't match.
 *
 * Usage:
 *   app.post('/webhooks/foodpanda', { preHandler: [verifyWebhookHmac('foodpanda')] }, handler)
 */
import type { FastifyRequest, FastifyReply, HookHandlerDoneFunction } from 'fastify';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Platform-specific HMAC configuration.
 * Each entry maps a platform key to:
 *   - envVar: the env var holding the shared secret
 *   - headerName: the HTTP header carrying the signature
 *   - algorithm: HMAC algorithm (default sha256)
 *   - prefix: optional prefix stripped from the header value (e.g. 'sha256=')
 */
interface HmacConfig {
  envVar: string;
  headerName: string;
  algorithm: string;
  prefix: string;
}

const PLATFORM_HMAC_CONFIG: Record<string, HmacConfig> = {
  foodpanda: {
    envVar: 'WEBHOOK_SECRET_FOODPANDA',
    headerName: 'x-foodpanda-signature',
    algorithm: 'sha256',
    prefix: 'sha256=',
  },
  cheetay: {
    envVar: 'WEBHOOK_SECRET_CHEETAY',
    headerName: 'x-cheetay-signature',
    algorithm: 'sha256',
    prefix: 'sha256=',
  },
  careem: {
    envVar: 'WEBHOOK_SECRET_CAREEM',
    headerName: 'x-careem-signature',
    algorithm: 'sha256',
    prefix: 'sha256=',
  },
  jazzcash: {
    envVar: 'WEBHOOK_SECRET_JAZZCASH',
    headerName: 'x-jazzcash-signature',
    algorithm: 'sha256',
    prefix: '',
  },
  easypaisa: {
    envVar: 'WEBHOOK_SECRET_EASYPAISA',
    headerName: 'x-easypaisa-signature',
    algorithm: 'sha256',
    prefix: '',
  },
  sadapay: {
    envVar: 'WEBHOOK_SECRET_SADAPAY',
    headerName: 'x-sadapay-signature',
    algorithm: 'sha256',
    prefix: 'sha256=',
  },
};

/**
 * Verify a raw HMAC signature using timing-safe comparison.
 */
function verifySignature(
  payload: string | Buffer,
  signature: string,
  secret: string,
  algorithm: string,
): boolean {
  const computed = createHmac(algorithm, secret)
    .update(typeof payload === 'string' ? payload : payload)
    .digest('hex');

  // Timing-safe comparison to prevent timing attacks
  try {
    const sigBuf = Buffer.from(signature, 'hex');
    const computedBuf = Buffer.from(computed, 'hex');
    if (sigBuf.length !== computedBuf.length) return false;
    return timingSafeEqual(sigBuf, computedBuf);
  } catch {
    return false;
  }
}

/**
 * Create a Fastify preHandler hook that verifies the HMAC signature
 * for a specific webhook platform.
 *
 * On signature mismatch, logs the event to `third_party_webhook_logs`
 * with `signature_valid=false` and returns 401.
 */
export function verifyWebhookHmac(platform: string) {
  return async function hmacVerifier(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const config = PLATFORM_HMAC_CONFIG[platform];
    if (!config) {
      reply.code(500).send({ error: `Unknown webhook platform: ${platform}` });
      return;
    }

    const secret = process.env[config.envVar];
    if (!secret) {
      request.log.error(`Webhook secret not configured: ${config.envVar}`);
      reply.code(500).send({ error: 'Webhook verification not configured' });
      return;
    }

    // Get the signature header
    const rawSignature = request.headers[config.headerName] as string | undefined;
    if (!rawSignature) {
      // Log the failed verification attempt
      await logWebhookAttempt(request, platform, false, 'Missing signature header');
      reply.code(401).send({
        error: {
          code: 'WEBHOOK_SIGNATURE_MISSING',
          message: `Missing ${config.headerName} header`,
        },
      });
      return;
    }

    // Strip prefix if present (e.g. 'sha256=' from GitHub-style signatures)
    const signature = config.prefix && rawSignature.startsWith(config.prefix)
      ? rawSignature.slice(config.prefix.length)
      : rawSignature;

    // Get the raw body for signature verification
    const rawBody = JSON.stringify(request.body);

    const isValid = verifySignature(rawBody, signature, secret, config.algorithm);

    if (!isValid) {
      await logWebhookAttempt(request, platform, false, 'Signature mismatch');
      reply.code(401).send({
        error: {
          code: 'WEBHOOK_SIGNATURE_INVALID',
          message: 'Webhook signature verification failed',
        },
      });
      return;
    }

    // Log successful verification
    await logWebhookAttempt(request, platform, true);
  };
}

/**
 * Log a webhook verification attempt to the database for audit purposes.
 */
async function logWebhookAttempt(
  request: FastifyRequest,
  platform: string,
  signatureValid: boolean,
  failureReason?: string,
): Promise<void> {
  try {
    // Access the pool from the request server decoration
    const server = request.server as any;
    const pool = server.pg ?? server.db;
    if (!pool?.query) return;

    await pool.query(
      `INSERT INTO third_party_webhook_logs 
        (id, platform, endpoint, method, headers, body_snippet, signature_valid, failure_reason, received_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
      [
        require('crypto').randomUUID(),
        platform,
        request.url,
        request.method,
        JSON.stringify({ 
          'content-type': request.headers['content-type'],
          'user-agent': request.headers['user-agent'],
        }),
        JSON.stringify(request.body).slice(0, 500), // Truncate for storage
        signatureValid,
        failureReason ?? null,
      ],
    );
  } catch (err) {
    // Don't fail the request just because logging failed
    request.log.error({ err }, 'Failed to log webhook attempt');
  }
}

export { PLATFORM_HMAC_CONFIG };
