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

// One global monotonic factory per process/device.
const ulidFactory = monotonicFactory();

export function ulid(): string {
  return ulidFactory();
}

/** Validate that a string is a well-formed ULID (length 26, Crockford base32) */
export function isUlid(value: string): boolean {
  return /^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/.test(value);
}
