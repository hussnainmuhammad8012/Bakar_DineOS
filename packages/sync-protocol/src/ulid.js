"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ulid = ulid;
exports.isUlid = isUlid;
const ulid_1 = require("ulid");
// One global monotonic factory per process/device.
const ulidFactory = (0, ulid_1.monotonicFactory)();
function ulid() {
    return ulidFactory();
}
/** Validate that a string is a well-formed ULID (length 26, Crockford base32) */
function isUlid(value) {
    return /^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/.test(value);
}
