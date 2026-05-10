/**
 * packages/delivery/src/hmac.ts
 *
 * HMAC signature verification for all 3rd-party webhooks.
 * Plan 12.2: hmac_sha256(body, secret).hex == header value
 * Plan 12.4: Cheetay uses HMAC-SHA512
 */
import { createHmac, timingSafeEqual } from 'crypto';
import type { ThirdPartyPlatform } from './types.ts';

type Algorithm = 'sha256' | 'sha512';

const PLATFORM_ALGO: Record<ThirdPartyPlatform, Algorithm> = {
  foodpanda: 'sha256',
  careem:    'sha256',
  cheetay:   'sha512',  // plan 12.4: X-Cheetay-Sig is HMAC-SHA512
  own_fleet: 'sha256',
  other:     'sha256',
};

/**
 * Verifies the HMAC signature from a 3rd-party webhook request.
 * Uses timing-safe comparison to prevent timing attacks.
 *
 * @param platform - Which platform sent the webhook
 * @param rawBody  - The raw request body bytes (Buffer/string)
 * @param secret   - The webhook secret for this outlet (decrypted)
 * @param header   - The value of X-{Platform}-Signature header
 * @returns true if the signature matches
 */
export function verifyWebhookSignature(
  platform: ThirdPartyPlatform,
  rawBody: Buffer | string,
  secret: string,
  header: string
): boolean {
  try {
    const algo = PLATFORM_ALGO[platform];
    const expected = createHmac(algo, secret)
      .update(rawBody)
      .digest('hex');

    // Strip any prefix like "sha256=" that some platforms prepend
    const actual = header.replace(/^(sha256|sha512)=/, '');

    if (expected.length !== actual.length) return false;

    return timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(actual, 'hex')
    );
  } catch {
    return false;
  }
}

/** Returns the signature header name for each platform */
export function signatureHeaderName(platform: ThirdPartyPlatform): string {
  const map: Record<ThirdPartyPlatform, string> = {
    foodpanda: 'x-foodpanda-signature',
    careem:    'x-careem-signature',
    cheetay:   'x-cheetay-sig',
    own_fleet: 'x-pos-signature',
    other:     'x-signature',
  };
  return map[platform];
}
