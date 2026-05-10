/**
 * @pos/sync-protocol/ulid.ts
 * ULID factory for offline-capable record IDs (Part 5.2).
 *
 * ULIDs are preferred over UUIDv4 because:
 * - 26-char Crockford base32, lexicographically sortable by creation time.
 * - Index locality — B-tree pages stay hot.
 * - 80 random bits → negligible collision probability across all devices.
 * - Monotonic factory ensures no collision within the same millisecond.
 *
 * Cloud and local share the SAME ID for the same record.
 * No "local_id vs server_id" mapping needed.
 */

import { monotonicFactory } from 'ulid';
import { randomUUID } from 'crypto';

// One global monotonic factory per process/device.
const ulidFactory = monotonicFactory();

export function ulid(): string {
  return ulidFactory();
}

/** Validate that a string is a well-formed ULID (length 26, Crockford base32) */
export function isUlid(value: string): boolean {
  return /^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/.test(value);
}

/**
 * Generate an offline order ID with OFF- prefix.
 * Format: OFF-<BranchCode>-<TerminalId>-<UUIDv4>
 * Source: TRANSFORMATION_PLAN Phase 7 (GAP-017)
 */
export function generateOfflineOrderId(branchCode: string, terminalId: string): string {
  const safeBranch = branchCode.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
  const safeTerminal = terminalId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
  return `OFF-${safeBranch}-${safeTerminal}-${randomUUID()}`;
}

/** Validate that a string is a valid order ID (ULID or OFF- prefixed) */
export function isValidOrderId(value: string): boolean {
  if (isUlid(value)) return true;
  return /^OFF-[A-Z0-9]{1,8}-[A-Z0-9]{1,8}-[a-f0-9-]{36}$/i.test(value);
}
