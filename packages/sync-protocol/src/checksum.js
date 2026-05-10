"use strict";
/**
 * @pos/sync-protocol/checksum.ts
 * SHA-256 batch checksum for data integrity validation (Part 5.7).
 *
 * Every sync push batch carries a SHA-256 of its canonical payload.
 * Server recomputes and rejects with 400 BATCH_CHECKSUM_MISMATCH on mismatch.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeBatchChecksum = computeBatchChecksum;
exports.verifyBatchChecksum = verifyBatchChecksum;
const crypto_1 = require("crypto");
/**
 * Compute a canonical SHA-256 checksum over a sorted array of SyncRecords.
 * Records are sorted by HLC asc for determinism across device and server.
 */
function computeBatchChecksum(records) {
    const sorted = [...records].sort((a, b) => {
        if (a.hlc < b.hlc)
            return -1;
        if (a.hlc > b.hlc)
            return 1;
        return a.id < b.id ? -1 : 1;
    });
    const canonical = JSON.stringify(sorted.map(r => ({
        id: r.id,
        table: r.table,
        op: r.op,
        hlc: r.hlc,
        payload: r.payload,
    })));
    return (0, crypto_1.createHash)('sha256').update(canonical, 'utf8').digest('hex');
}
/** Verify that a received batch matches its declared checksum */
function verifyBatchChecksum(records, declared) {
    return computeBatchChecksum(records) === declared;
}
