/**
 * packages/delivery/src/careem-oauth.ts
 *
 * Careem OAuth 2.0 client credentials token management.
 * Plan 12.3: tokens cached in Redis, TTL = expires_in - 60s, refresh on 401.
 */

interface TokenCache {
  token:      string;
  expiresAt:  number; // epoch ms
}

// Simple in-process cache — real implementation would use Redis
const cache = new Map<string, TokenCache>();

export interface CareemOAuthConfig {
  api_base:      string;
  client_id:     string;
  client_secret: string;
  outlet_id:     string;
}

/**
 * Returns a valid Careem access token, refreshing if necessary.
 * Cache key is scoped to outlet_id to support multiple Careem outlets.
 */
export async function getCareemToken(config: CareemOAuthConfig): Promise<string> {
  const cacheKey = `careem:token:${config.outlet_id}`;
  const cached   = cache.get(cacheKey);

  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

  const res = await fetch(`${config.api_base}/oauth/token`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type:    'client_credentials',
      client_id:     config.client_id,
      client_secret: config.client_secret,
    }),
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    throw new Error(`Careem OAuth failed: ${res.status}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number };
  const expiresAt = Date.now() + (data.expires_in - 60) * 1000; // subtract 60s buffer

  cache.set(cacheKey, { token: data.access_token, expiresAt });
  return data.access_token;
}

/** Invalidates the cached token (called on 401 response) */
export function invalidateCareemToken(outletId: string): void {
  cache.delete(`careem:token:${outletId}`);
}

/**
 * Careem status vocabulary → our delivery_status
 * Plan 12.3: "Careem's vocabulary: accepted, food_ready, picked_up, delivered, cancelled"
 */
export const CAREEM_STATUS_MAP: Record<string, string> = {
  accepted:   'assigned',
  food_ready: 'picked_up',
  picked_up:  'en_route',
  delivered:  'delivered',
  cancelled:  'cancelled',
};
