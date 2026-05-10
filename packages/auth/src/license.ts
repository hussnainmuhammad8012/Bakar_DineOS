/**
 * packages/auth/src/license.ts
 *
 * Part 13.4 — License Key System
 *
 * Format: POS-AAAA-BBBB-CCCC-DDDD-EEEE (24 chars + dashes)
 * Encoding: Crockford base32
 *
 * Generation:
 *   1. Random 80 bits → base32 → first 16 chars.
 *   2. HMAC-SHA256(LICENSE_HMAC_SECRET, payload) first 20 bits → base32 → 4 checksum chars.
 *   3. Stored verbatim in license_keys.key_value; SHA-256 hash in license_keys.key_signature.
 *
 * Activation:
 *   1. Recompute checksum → mismatch = INVALID_LICENSE.
 *   2. Lookup by hash; status must be 'issued'.
 *   3. Atomically: insert devices row, mark license 'activated'.
 */
import { randomBytes, createHmac, createHash } from 'crypto';

// Crockford base32 alphabet (excludes I, L, O, U to avoid ambiguity)
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function encodeCrockford(buffer: Buffer, outputLength: number): string {
  let result = '';
  let bits = 0;
  let value = 0;

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5 && result.length < outputLength) {
      bits -= 5;
      result += CROCKFORD[(value >>> bits) & 0x1f];
    }
  }

  // Handle remaining bits
  if (bits > 0 && result.length < outputLength) {
    result += CROCKFORD[(value << (5 - bits)) & 0x1f];
  }

  return result.slice(0, outputLength);
}

function getHmacSecret(): string {
  const secret = process.env['LICENSE_HMAC_SECRET'];
  if (!secret) throw new Error('LICENSE_HMAC_SECRET is not set');
  return secret;
}

/**
 * Generate a new license key.
 * @returns The formatted key: POS-AAAA-BBBB-CCCC-DDDD-EEEE
 */
export function generateLicenseKey(): string {
  const secret = getHmacSecret();

  // 1. Random 80 bits → 16 Crockford base32 chars
  const randomPart = randomBytes(10);
  const randomChars = encodeCrockford(randomPart, 16);

  // 2. Checksum: HMAC-SHA256 of random part → first 20 bits → 4 chars
  const hmac = createHmac('sha256', secret).update(randomPart).digest();
  const checksumChars = encodeCrockford(hmac.subarray(0, 3), 4);

  // 3. Full raw key: 16 + 4 = 20 chars
  const rawKey = randomChars + checksumChars;

  // 4. Format as POS-AAAA-BBBB-CCCC-DDDD-EEEE
  const formatted = `POS-${rawKey.slice(0, 4)}-${rawKey.slice(4, 8)}-${rawKey.slice(8, 12)}-${rawKey.slice(12, 16)}-${rawKey.slice(16, 20)}`;

  return formatted;
}

/**
 * Validate the checksum of a license key.
 * Does NOT check database status (issued/activated/revoked).
 *
 * @param key - Full formatted key: POS-XXXX-XXXX-XXXX-XXXX-XXXX
 * @returns true if the checksum is valid
 */
export function validateLicenseChecksum(key: string): boolean {
  const secret = getHmacSecret();

  // Strip prefix and dashes
  const raw = key.replace(/^POS-/, '').replace(/-/g, '');
  if (raw.length !== 20) return false;

  const randomChars = raw.slice(0, 16);
  const providedChecksum = raw.slice(16, 20);

  // Re-derive the random bytes from the Crockford chars
  // Since we encoded 10 bytes → 16 chars, we need to decode back
  const randomBytes = decodeCrockford(randomChars);
  if (!randomBytes) return false;

  const hmac = createHmac('sha256', secret).update(randomBytes).digest();
  const expectedChecksum = encodeCrockford(hmac.subarray(0, 3), 4);

  return providedChecksum === expectedChecksum;
}

/**
 * SHA-256 hash of the key for lookup without revealing the plaintext key.
 */
export function hashLicenseKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function decodeCrockford(str: string): Buffer | null {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of str.toUpperCase()) {
    const idx = CROCKFORD.indexOf(char);
    if (idx === -1) return null;

    value = (value << 5) | idx;
    bits += 5;

    while (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 0xff);
    }
  }

  return Buffer.from(bytes);
}
