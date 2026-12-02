/**
 * packages/auth/src/jwt.ts
 *
 * B-005 — Separate JWT contexts (POS, Dashboard, Superadmin)
 *
 * Each context uses a distinct secret so a token issued for one surface
 * cannot be replayed against another. If RS256 keypairs are available they
 * take precedence; otherwise we fall back to HS256 with the per-context
 * secret.
 *
 * Secret env vars (HS256 fallback):
 *   JWT_SECRET_POS          – POS terminals / sync endpoints
 *   JWT_SECRET_DASHBOARD    – Tenant dashboard / manager web app
 *   JWT_SECRET_SUPERADMIN   – Superadmin control plane
 *
 * RS256 keypair env vars (optional, override HS256 per context):
 *   JWT_PRIVATE_KEY_POS  / JWT_PUBLIC_KEY_POS
 *   JWT_PRIVATE_KEY_DASHBOARD / JWT_PUBLIC_KEY_DASHBOARD
 *   JWT_PRIVATE_KEY_SUPERADMIN / JWT_PUBLIC_KEY_SUPERADMIN
 *
 * Token claims:
 *   iss  – 'dine-os'
 *   aud  – context string ('pos' | 'dashboard' | 'superadmin')
 *   ctx  – same as aud (explicit claim for middleware routing)
 *   jti  – UUID v4 (random)
 *   sub  – subject (user id or device id)
 *   iat  – issued-at
 *   exp  – expiry
 *   token_type – access (default) or refresh (when explicitly requested)
 *   ... plus any additional caller-provided payload fields
 */

import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

// ─── Types ────────────────────────────────────────────────────────────────────

export type JwtContext = 'pos' | 'dashboard' | 'superadmin';

/**
 * The fixed claims that are always present on a DINE-OS token.
 */
export interface DineTokenClaims {
  iss: 'dine-os';
  aud: JwtContext;
  ctx: JwtContext;
  jti: string;
  token_type: 'access' | 'refresh';
  sub: string;
  iat: number;
  exp: number;
}

/**
 * Options for signAccessToken.
 *
 * `payload` may contain any additional claims you need (e.g. tenant_id,
 * role_keys, outlet_scope) — they are merged with the fixed claims.
 * `expiresIn` defaults to '15m'.
 */
export interface SignOptions {
  ctx: JwtContext;
  payload: Record<string, unknown> & { sub: string };
  expiresIn?: string | number;
}

/**
 * The verified payload returned by verifyAccessToken.
 * Typed as the fixed claims merged with arbitrary additional fields.
 */
export type VerifiedToken = DineTokenClaims & Record<string, unknown>;

// ─── Internal helpers ─────────────────────────────────────────────────────────

interface ContextKeys {
  signingKey: string;
  verifyKey: string;
  algorithm: 'RS256' | 'HS256';
}

/**
 * Resolve signing / verification keys for a given context.
 *
 * Priority:
 *   1. RS256 private key env var (if set)        → RS256
 *   2. HS256 per-context secret env var (if set) → HS256
 *   3. Generic JWT_SECRET fallback               → HS256
 *
 * Throws if no key can be found at all.
 */
function getContextKeys(ctx: JwtContext): ContextKeys {
  const upper = ctx.toUpperCase(); // 'POS' | 'DASHBOARD' | 'SUPERADMIN'

  const privateKey = process.env[`JWT_PRIVATE_KEY_${upper}`]?.replace(/\\n/g, '\n');
  const publicKey  = process.env[`JWT_PUBLIC_KEY_${upper}`]?.replace(/\\n/g, '\n');

  if (privateKey && publicKey) {
    return { signingKey: privateKey, verifyKey: publicKey, algorithm: 'RS256' };
  }

  const hmacSecret =
    process.env[`JWT_SECRET_${upper}`] ??
    // Last-resort generic fallback (present in existing deployments).
    process.env['JWT_SECRET'];

  if (!hmacSecret) {
    throw new Error(
      `No JWT secret configured for context "${ctx}". ` +
        `Set JWT_SECRET_${upper} (or JWT_PRIVATE_KEY_${upper} + JWT_PUBLIC_KEY_${upper} for RS256).`,
    );
  }

  return { signingKey: hmacSecret, verifyKey: hmacSecret, algorithm: 'HS256' };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Sign an access token for the specified context.
 *
 * The returned JWT is self-contained: verifyAccessToken(token, ctx) will
 * accept it and reject it for any other context.
 *
 * @example
 * ```ts
 * const token = await signAccessToken({
 *   ctx: 'pos',
 *   payload: { sub: device.id, tenant_id: outlet.tenantId },
 *   expiresIn: '8h',
 * });
 * ```
 */
export function signAccessToken(options: SignOptions): string {
  const { ctx, payload, expiresIn = '15m' } = options;
  const { signingKey, algorithm } = getContextKeys(ctx);

  const jti = randomUUID();

  const claims: Record<string, unknown> = {
    ...payload,
    token_type: payload.token_type ?? 'access',
    iss: 'dine-os',
    aud: ctx,
    ctx,
    jti,
  };

  // `sub` must be a string – enforce it.
  if (typeof claims['sub'] !== 'string' || !claims['sub']) {
    throw new TypeError('signAccessToken: payload.sub must be a non-empty string');
  }

  const signOptions: jwt.SignOptions = {
    algorithm: algorithm as jwt.Algorithm,
  };
  if (expiresIn !== undefined) {
    signOptions.expiresIn = expiresIn as any;
  }

  return jwt.sign(claims, signingKey, signOptions);
}

/**
 * Verify an access token and assert it belongs to `expectedCtx`.
 *
 * Steps:
 *   1. Decode (without verifying) to read the `ctx` claim for key lookup.
 *   2. Verify signature + standard claims (exp, nbf, iss) with the
 *      context-appropriate key.
 *   3. Assert `aud` and `ctx` match `expectedCtx`.
 *
 * Throws a descriptive error (which middleware can map to HTTP 401) on
 * any failure.
 *
 * @param token       – Raw Bearer token string
 * @param expectedCtx – The context this endpoint accepts
 * @returns           Verified, typed payload
 */
export function verifyAccessToken(token: string, expectedCtx: JwtContext): VerifiedToken {
  // Step 1 – peek at ctx without signature verification so we can pick the
  // right key. We do NOT trust the ctx value yet; it just tells us which
  // key to use for the full verify call below.
  const decoded = jwt.decode(token, { complete: false }) as Record<string, unknown> | null;

  if (!decoded || typeof decoded !== 'object') {
    throw new Error('TOKEN_INVALID: unable to decode token');
  }

  // Use `ctx` if present, fall back to `aud` for tokens issued by older code.
  const rawCtx = (decoded['ctx'] ?? decoded['aud']) as string | undefined;

  // Validate rawCtx is a known context so we can safely use it for key lookup.
  const validContexts: JwtContext[] = ['pos', 'dashboard', 'superadmin'];
  if (!rawCtx || !validContexts.includes(rawCtx as JwtContext)) {
    throw new Error(
      `TOKEN_INVALID: missing or unknown ctx claim "${rawCtx}". Expected one of: ${validContexts.join(', ')}`,
    );
  }

  const tokenCtx = rawCtx as JwtContext;

  // Step 2 – verify with the key that corresponds to the token's own ctx.
  const { verifyKey, algorithm } = getContextKeys(tokenCtx);

  let verified: VerifiedToken;
  try {
    verified = jwt.verify(token, verifyKey, {
      algorithms: [algorithm as jwt.Algorithm],
      issuer: 'dine-os',
    }) as VerifiedToken;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`TOKEN_INVALID: ${message}`);
  }

  // Step 3 – context isolation check. A POS token must NOT work on a
  // dashboard endpoint even if both happen to use the same fallback
  // JWT_SECRET. We enforce this explicitly.
  const verifiedCtx = (verified['ctx'] ?? verified['aud']) as string | undefined;
  const verifiedAud = verified['aud'] as string | undefined;

  if (verifiedCtx !== expectedCtx || verifiedAud !== expectedCtx) {
    throw new Error(
      `TOKEN_CTX_MISMATCH: token ctx="${verifiedCtx}" aud="${verifiedAud}", ` +
        `but endpoint expects "${expectedCtx}"`,
    );
  }

  return verified;
}

/**
 * Convenience helper: sign a single-use override token (B-009).
 *
 * Uses the dashboard context (or a dedicated override secret if
 * JWT_SECRET_OVERRIDE is set) and embeds purpose metadata so the
 * consuming endpoint can assert it's not a plain access token.
 */
export interface OverrideTokenPayload {
  requesterId: string;
  approverId: string;
  permissionKey: string;
  jti: string;
  expiresAt: string;
}

export function signOverrideToken(args: OverrideTokenPayload): string {
  // Override tokens are short-lived (5 minutes).  We re-use the dashboard
  // secret unless a dedicated JWT_SECRET_OVERRIDE is configured.
  const secret =
    process.env['JWT_SECRET_OVERRIDE'] ??
    process.env['JWT_SECRET_DASHBOARD'] ??
    process.env['JWT_SECRET'];

  if (!secret) {
    throw new Error('No secret available for override tokens (set JWT_SECRET_OVERRIDE or JWT_SECRET_DASHBOARD).');
  }

  return jwt.sign(
    {
      iss: 'dine-os',
      aud: 'dashboard',
      ctx: 'dashboard',
      purpose: 'pin_override',
      sub: args.requesterId,
      approver_id: args.approverId,
      requester_id: args.requesterId,
      permission_key: args.permissionKey,
      expires_at: args.expiresAt,
      jti: args.jti,
    },
    secret,
    {
      algorithm: 'HS256',
      expiresIn: '5m',
    },
  );
}
