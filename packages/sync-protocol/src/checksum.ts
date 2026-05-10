/**
 * @pos/sync-protocol/checksum.ts
 * SHA-256 batch checksum for data integrity validation (Part 5.7).
 *
 * Every sync push batch carries a SHA-256 of its canonical payload.
 * Server recomputes and rejects with 400 BATCH_CHECKSUM_MISMATCH on mismatch.
 */

import { createHash } from 'crypto';
import type { SyncRecord } from './envelope.ts';

/**
 * Compute a canonical SHA-256 checksum over a sorted array of SyncRecords.
 * Records are sorted by HLC asc for determinism across device and server.
 */
export function computeBatchChecksum(records: SyncRecord[]): string {
  const sorted = [...records].sort((a, b) => {
    if (a.hlc < b.hlc) return -1;
    if (a.hlc > b.hlc) return 1;
    return a.id < b.id ? -1 : 1;
  });

  const canonical = JSON.stringify(
    sorted.map(r => ({
      id: r.id,
      table: r.table,
      op: r.op,
      hlc: r.hlc,
      payload: r.payload,
    }))
  );

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/** Verify that a received batch matches its declared checksum */
export function verifyBatchChecksum(records: SyncRecord[], declared: string): boolean {
  return computeBatchChecksum(records) === declared;
}
