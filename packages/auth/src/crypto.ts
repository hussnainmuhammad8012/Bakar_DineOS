/**
 * packages/auth/src/crypto.ts
 *
 * Part 13.1 — Field-Level Encryption (AES-256-GCM)
 *
 * Output format: <key_id>:<iv_base64>:<tag_base64>:<ciphertext_base64>
 * AAD: a stable string per field (e.g., "customers.phone:<customer_id>")
 *      so a swapped ciphertext is detected.
 *
 * Fields encrypted at rest:
 *   customers.phone, customers.cnic, delivery_orders.customer_phone,
 *   delivery_orders.customer_address, outlet_tax_authorities.encrypted_api_key,
 *   third_party_platform_configs.encrypted_api_key, superadmin_users.totp_secret.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm' as const;
const IV_LENGTH = 12;  // 96-bit IV for GCM (NIST recommended)
const TAG_LENGTH = 16; // 128-bit tag

function getKey(): { keyId: string; key: Buffer } {
  const keyBase64 = process.env['FIELD_ENC_KEY_BASE64'];
  const keyId     = process.env['FIELD_ENC_KEY_ID'] ?? 'v1';

  if (!keyBase64) {
    throw new Error('FIELD_ENC_KEY_BASE64 is not set. Cannot perform field encryption.');
  }

  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error(`FIELD_ENC_KEY must be exactly 32 bytes (got ${key.length})`);
  }

  return { keyId, key };
}

/**
 * Encrypt a plaintext string with AES-256-GCM.
 *
 * @param plaintext - The sensitive value to encrypt
 * @param aad       - Additional Authenticated Data (e.g., "customers.phone:uuid")
 *                    Prevents ciphertext swapping between rows/fields.
 * @returns Encoded string: "<key_id>:<iv_base64>:<tag_base64>:<ciphertext_base64>"
 */
export function encryptField(plaintext: string, aad: string): string {
  const { keyId, key } = getKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  cipher.setAAD(Buffer.from(aad, 'utf8'));

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return [
    keyId,
    iv.toString('base64'),
    tag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

/**
 * Decrypt a field previously encrypted with encryptField.
 *
 * @param ciphertext - The "<key_id>:<iv>:<tag>:<data>" string
 * @param aad        - Must match the AAD used during encryption
 * @returns The original plaintext
 * @throws If the ciphertext is tampered, swapped, or the key is wrong
 */
export function decryptField(ciphertext: string, aad: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 4) {
    throw new Error('Invalid encrypted field format (expected key_id:iv:tag:data)');
  }

  const [_keyId, ivB64, tagB64, dataB64] = parts;
  const { key } = getKey();

  // NOTE: In production, support key rotation by looking up
  // the key from a map keyed by _keyId. For now we only have one key.

  const iv  = Buffer.from(ivB64!, 'base64');
  const tag = Buffer.from(tagB64!, 'base64');
  const data = Buffer.from(dataB64!, 'base64');

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(data),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}
