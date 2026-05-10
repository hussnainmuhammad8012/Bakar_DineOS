/**
 * B-025 — Superadmin server hardening
 *
 * Middleware stack:
 * 1. IP allowlist (only configured IPs can access)
 * 2. TOTP verification (required on every request after login)
 * 3. Rate limiting (stricter than tenant API)
 * 4. Audit logging for all superadmin actions
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { createHmac } from 'crypto';

// ─── IP Allowlist ────────────────────────────────────────────────────────────

const ALLOWED_IPS = (process.env['SUPERADMIN_ALLOWED_IPS'] ?? '127.0.0.1,::1')
  .split(',')
  .map(ip => ip.trim());

export function ipAllowlistHook(request: FastifyRequest, reply: FastifyReply, done: () => void) {
  const clientIp = request.ip || request.headers['x-forwarded-for'] || 'unknown';
  const ip = Array.isArray(clientIp) ? clientIp[0] : String(clientIp).split(',')[0]?.trim();

  if (!ip || !ALLOWED_IPS.includes(ip)) {
    reply.code(403).send({
      error: {
        code: 'IP_NOT_ALLOWED',
        message: 'Access denied from this IP address.',
      },
    });
    return;
  }

  done();
}

// ─── TOTP Verification ──────────────────────────────────────────────────────

/**
 * Generate a TOTP code based on shared secret.
 * Simple HMAC-based OTP implementation (RFC 6238 compatible).
 */
export function generateTOTP(secret: string, window: number = 0): string {
  const epoch = Math.floor(Date.now() / 1000);
  const timeStep = 30; // 30-second window
  const counter = Math.floor(epoch / timeStep) + window;

  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const hmac = createHmac('sha1', Buffer.from(secret, 'base32' as any));
  hmac.update(counterBuffer);
  const hash = hmac.digest();

  const offset = hash[hash.length - 1]! & 0x0f;
  const code = (
    ((hash[offset]! & 0x7f) << 24) |
    ((hash[offset + 1]! & 0xff) << 16) |
    ((hash[offset + 2]! & 0xff) << 8) |
    (hash[offset + 3]! & 0xff)
  ) % 1000000;

  return code.toString().padStart(6, '0');
}

/**
 * Verify a TOTP code (checks current and adjacent windows).
 */
export function verifyTOTP(secret: string, code: string): boolean {
  for (const window of [-1, 0, 1]) {
    if (generateTOTP(secret, window) === code) {
      return true;
    }
  }
  return false;
}

/**
 * TOTP verification hook.
 * Requires X-TOTP-Code header on every request.
 */
export function totpVerificationHook(
  request: FastifyRequest,
  reply: FastifyReply,
  done: () => void,
) {
  // Skip TOTP for the TOTP setup endpoint itself
  if (request.url.includes('/totp/setup') || request.url.includes('/auth/login')) {
    done();
    return;
  }

  const totpCode = request.headers['x-totp-code'] as string | undefined;
  if (!totpCode) {
    reply.code(401).send({
      error: {
        code: 'TOTP_REQUIRED',
        message: 'X-TOTP-Code header is required for superadmin access.',
      },
    });
    return;
  }

  // Get the superadmin's TOTP secret from the request's auth context
  const authUser = (request as any).authUser;
  const totpSecret = authUser?.totp_secret ?? process.env['SUPERADMIN_TOTP_SECRET'];

  if (!totpSecret || !verifyTOTP(totpSecret, totpCode)) {
    reply.code(401).send({
      error: {
        code: 'TOTP_INVALID',
        message: 'Invalid or expired TOTP code.',
      },
    });
    return;
  }

  done();
}

// ─── Superadmin audit logging ───────────────────────────────────────────────

export async function superadminAudit(
  pool: any,
  args: {
    adminId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    details?: Record<string, unknown>;
    ipAddress: string;
  },
): Promise<void> {
  await pool.query(
    `INSERT INTO superadmin_audit_logs
       (id, admin_id, action, resource_type, resource_id, details, ip_address, occurred_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [
      require('crypto').randomUUID(),
      args.adminId,
      args.action,
      args.resourceType,
      args.resourceId,
      args.details ? JSON.stringify(args.details) : null,
      args.ipAddress,
    ],
  );
}

// ─── Registration ───────────────────────────────────────────────────────────

/**
 * Register all superadmin security middleware.
 */
export function registerSuperadminSecurity(fastify: FastifyInstance) {
  // IP allowlist on all routes
  fastify.addHook('onRequest', ipAllowlistHook);

  // TOTP on all routes (after auth)
  fastify.addHook('preHandler', totpVerificationHook);

  // Stricter rate limiting
  fastify.addHook('onRequest', async (request, reply) => {
    // Rate limit: 30 requests per minute per IP
    const key = `superadmin:rate:${request.ip}`;
    const redis = (fastify as any).redis;
    if (redis) {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, 60);
      if (count > 30) {
        reply.code(429).send({
          error: { code: 'RATE_LIMIT', message: 'Too many requests' },
        });
      }
    }
  });
}
