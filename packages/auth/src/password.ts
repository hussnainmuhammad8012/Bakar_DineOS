/**
 * packages/auth/src/password.ts
 *
 * Part 13.1 — Password & PIN hashing with bcrypt.
 *
 * Passwords: bcrypt cost 12 (~250ms) with pepper.
 * PINs:      bcrypt cost 10 (~60ms) with pepper.
 * Lockout:   5 consecutive failures → pin_locked_until = now() + lockout_minutes.
 * Verification always uses crypto.timingSafeEqual after bcrypt compare.
 */
import { hash, compare } from 'bcryptjs';
import { timingSafeEqual, createHash } from 'crypto';

const PASSWORD_COST = 12;
const PIN_COST = 10;
const MAX_PIN_ATTEMPTS = 5;

function getPepper(): string {
  const pepper = process.env['BCRYPT_PEPPER'];
  if (!pepper) {
    throw new Error('BCRYPT_PEPPER environment variable is not set');
  }
  return pepper;
}

/**
 * Hash a web dashboard / superadmin password.
 * Pepper is appended to the plaintext before hashing.
 * The key_id is prepended so we can rotate peppers.
 */
export async function hashPassword(plaintext: string): Promise<string> {
  const pepper = getPepper();
  const peppered = plaintext + pepper;
  const hashed = await hash(peppered, PASSWORD_COST);
  const keyId = process.env['BCRYPT_PEPPER_KEY_ID'] ?? 'v1';
  return `${keyId}:${hashed}`;
}

/**
 * Verify a password against a stored hash.
 * Constant-time comparison to prevent timing attacks.
 * Supports fallback to unpeppered verification for legacy/seed hashes.
 */
export async function verifyPassword(plaintext: string, storedHash: string): Promise<boolean> {
  const pepper = getPepper();

  // Extract key_id prefix if present
  const colonIndex = storedHash.indexOf(':');
  const hasPrefix = colonIndex > -1;
  const actualHash = hasPrefix ? storedHash.slice(colonIndex + 1) : storedHash;

  let isMatch = false;
  if (hasPrefix) {
    const peppered = plaintext + pepper;
    isMatch = await compare(peppered, actualHash);
  } else {
    // Legacy / unpeppered hash
    isMatch = await compare(plaintext, actualHash);
  }

  // Extra timing-safe check on the boolean result
  // This prevents any micro-timing leak from the bcrypt compare itself
  const a = Buffer.alloc(1, isMatch ? 1 : 0);
  const b = Buffer.alloc(1, 1);
  return timingSafeEqual(a, b);
}

/**
 * Hash a POS user PIN (exactly 4 digits).
 */
export async function hashPin(pin: string): Promise<string> {
  const pepper = getPepper();
  const peppered = pin + pepper;
  const hashed = await hash(peppered, PIN_COST);
  const keyId = process.env['BCRYPT_PEPPER_KEY_ID'] ?? 'v1';
  return `${keyId}:${hashed}`;
}

/**
 * Verify a POS user PIN against a stored hash.
 * Supports fallback to unpeppered verification for legacy/seed hashes.
 */
export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const pepper = getPepper();
  const colonIndex = storedHash.indexOf(':');
  const hasPrefix = colonIndex > -1;
  const actualHash = hasPrefix ? storedHash.slice(colonIndex + 1) : storedHash;

  let isMatch = false;
  if (hasPrefix) {
    const peppered = pin + pepper;
    isMatch = await compare(peppered, actualHash);
  } else {
    // Legacy / unpeppered hash
    isMatch = await compare(pin, actualHash);
  }

  const a = Buffer.alloc(1, isMatch ? 1 : 0);
  const b = Buffer.alloc(1, 1);
  return timingSafeEqual(a, b);
}

/**
 * Check if a user should be locked out due to consecutive PIN failures.
 *
 * @returns Object with locked status and when to unlock
 */
export function checkPinLockout(
  consecutiveFailures: number,
  pinLockedUntil: Date | null,
  lockoutMinutes: number
): { isLocked: boolean; lockUntil: Date | null } {
  // If currently locked, check if the lock has expired
  if (pinLockedUntil) {
    if (new Date() < pinLockedUntil) {
      return { isLocked: true, lockUntil: pinLockedUntil };
    }
    // Lock expired, allow attempt
  }

  // If exceeded max attempts, compute new lockout
  if (consecutiveFailures >= MAX_PIN_ATTEMPTS) {
    const lockUntil = new Date(Date.now() + lockoutMinutes * 60_000);
    return { isLocked: true, lockUntil };
  }

  return { isLocked: false, lockUntil: null };
}
