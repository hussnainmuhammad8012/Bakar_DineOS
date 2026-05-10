/**
 * B-029 — Field-level PII encryption
 *
 * Provides AEAD encryption (AES-256-GCM) for sensitive PII data
 * (e.g., customer phone numbers, emails, addresses) at rest in the database.
 *
 * Uses a single master key (PII_ENCRYPTION_KEY) injected via environment.
 * Generates a unique IV per encryption and appends the auth tag to ensure
 * both confidentiality and authenticity.
 */
import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits for GCM

/**
 * Get the master encryption key from environment.
 * Must be a 32-byte (256-bit) hex string or base64 string.
 */
function getMasterKey(): Buffer {
  const keyStr = process.env['PII_ENCRYPTION_KEY'];
  if (!keyStr) {
    throw new Error('PII_ENCRYPTION_KEY environment variable is not set. Cannot perform PII operations.');
  }

  const key = Buffer.from(keyStr, keyStr.length === 64 ? 'hex' : 'base64');
  if (key.length !== 32) {
    throw new Error(`Invalid PII_ENCRYPTION_KEY length: expected 32 bytes, got ${key.length}`);
  }
  return key;
}

/**
 * Encrypt a plaintext string.
 * Output format: Base64( iv(12) + authTag(16) + ciphertext )
 *
 * @param plaintext The string to encrypt (e.g., '+923001234567')
 * @returns The encrypted string representation
 */
export function encryptPII(plaintext: string | null | undefined): string | null {
  if (plaintext === null || plaintext === undefined) return null;
  if (plaintext === '') return '';

  const key = getMasterKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Prepend IV and AuthTag to ciphertext
  // Buffer structure: [IV (12 bytes)] [AuthTag (16 bytes)] [Ciphertext]
  const payload = Buffer.concat([iv, authTag, ciphertext]);
  return payload.toString('base64');
}

/**
 * Decrypt a previously encrypted PII string.
 *
 * @param encryptedPayload Base64 encoded payload from encryptPII
 * @returns The decrypted plaintext string
 */
export function decryptPII(encryptedPayload: string | null | undefined): string | null {
  if (encryptedPayload === null || encryptedPayload === undefined) return null;
  if (encryptedPayload === '') return '';

  const key = getMasterKey();
  const buffer = Buffer.from(encryptedPayload, 'base64');

  if (buffer.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('Invalid encrypted payload: too short');
  }

  const iv = buffer.subarray(0, IV_LENGTH);
  const authTag = buffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = buffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  try {
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  } catch (err: any) {
    throw new Error(`Failed to decrypt PII: ${err.message}. Authentication tag mismatch or invalid key.`);
  }
}

/**
 * Helper to encrypt an object's PII fields in-place or returning a new object.
 *
 * @param record Database record
 * @param fields Array of field names to encrypt
 */
export function encryptRecordFields<T extends Record<string, any>>(record: T, fields: (keyof T)[]): T {
  const result = { ...record };
  for (const field of fields) {
    if (typeof result[field] === 'string') {
      result[field] = encryptPII(result[field] as string) as any;
    }
  }
  return result;
}

/**
 * Helper to decrypt an object's PII fields in-place or returning a new object.
 *
 * @param record Database record
 * @param fields Array of field names to decrypt
 */
export function decryptRecordFields<T extends Record<string, any>>(record: T, fields: (keyof T)[]): T {
  const result = { ...record };
  for (const field of fields) {
    if (typeof result[field] === 'string') {
      result[field] = decryptPII(result[field] as string) as any;
    }
  }
  return result;
}
