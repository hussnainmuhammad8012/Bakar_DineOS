"use strict";
/**
 * @pos/sync-protocol/resolver.ts
 * Applies conflict resolution rules to a pair of (device, server) records.
 * Called by the server's sync/push handler for each incoming record.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveConflict = resolveConflict;
const hlc_ts_1 = require("./hlc.ts");
const policies_ts_1 = require("./policies.ts");
/**
 * Resolve a conflict between an incoming device record and the current server record.
 * Returns the SyncPushResult and optionally the final payload to write to DB.
 */
function resolveConflict(deviceRecord, serverRecord, serverHlcNow) {
    const policy = (0, policies_ts_1.getPolicyForTable)(deviceRecord.table);
    // No existing server record — always accept inserts (any policy)
    if (!serverRecord) {
        return {
            result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
            finalPayload: deviceRecord.payload,
        };
    }
    switch (policy.strategy) {
        case 'append_only': {
            // These tables only ever have inserts; each has a unique ID. Accept always.
            return {
                result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
                finalPayload: deviceRecord.payload,
            };
        }
        case 'server_wins': {
            // Discard device update; server record stands.
            return {
                result: {
                    id: deviceRecord.id,
                    status: 'conflict',
                    server_hlc: serverRecord.hlc,
                    conflict_with: serverRecord.payload,
                    error: 'server_wins: device update discarded',
                },
                finalPayload: null, // Do not write anything
            };
        }
        case 'device_wins': {
            // For inserts → idempotency already handled upstream.
            // For updates → device wins on the mergeFields; rest kept from server.
            if (deviceRecord.op === 'insert') {
                return {
                    result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
                    finalPayload: deviceRecord.payload,
                };
            }
            // Merge: server base + device mergeFields
            const merged = { ...serverRecord.payload };
            const mergeFields = policy.mergeFields ?? Object.keys(deviceRecord.payload);
            for (const field of mergeFields) {
                if (field in deviceRecord.payload) {
                    merged[field] = deviceRecord.payload[field];
                }
            }
            return {
                result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
                finalPayload: merged,
            };
        }
        case 'last_write_wins': {
            const deviceWins = hlc_ts_1.HLC.compare(deviceRecord.hlc, serverRecord.hlc) >= 0;
            if (deviceWins) {
                return {
                    result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
                    finalPayload: deviceRecord.payload,
                };
            }
            return {
                result: {
                    id: deviceRecord.id,
                    status: 'conflict',
                    server_hlc: serverRecord.hlc,
                    conflict_with: serverRecord.payload,
                },
                finalPayload: null,
            };
        }
        case 'delta_sum': {
            // For inventory_items.current_stock: apply the numeric delta, not the raw value.
            const merged = { ...serverRecord.payload };
            const deltaFields = policy.deltaFields ?? [];
            for (const field of deltaFields) {
                const serverVal = Number(serverRecord.payload[field] ?? 0);
                const deviceVal = Number(deviceRecord.payload[field] ?? 0);
                // Device payload for delta_sum tables stores the DELTA (not final value)
                merged[field] = serverVal + deviceVal;
            }
            return {
                result: { id: deviceRecord.id, status: 'accepted', server_hlc: serverHlcNow },
                finalPayload: merged,
            };
        }
        default: {
            // Safe default: server wins
            return {
                result: {
                    id: deviceRecord.id,
                    status: 'rejected',
                    error: `Unknown strategy for table ${deviceRecord.table}`,
                },
                finalPayload: null,
            };
        }
    }
}
