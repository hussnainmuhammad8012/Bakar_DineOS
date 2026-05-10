/**
 * B-033 — Audit log hash chain worker
 *
 * Runs hourly to compute SHA-256 over newly-finalized audit log rows
 * in ascending ID order, linking each chain record to the previous one.
 *
 * If tampering is detected (re-verification hash mismatch), a critical
 * alert is fired via the superadmin notification system.
 */
import { createHash } from 'crypto';
import type { Pool } from 'pg';

interface ChainRecord {
  id: string;
  partition_name: string;
  row_count: number;
  sha256: string;
  prev_sha256: string | null;
  computed_at: string;
}

/**
 * Compute the SHA-256 hash for a set of audit log rows.
 * Rows must be in ascending ID order for deterministic hashing.
 */
function hashRows(rows: Record<string, unknown>[]): string {
  const hasher = createHash('sha256');
  for (const row of rows) {
    // Hash the serialized row — deterministic JSON key ordering
    const keys = Object.keys(row).sort();
    const normalized: Record<string, unknown> = {};
    for (const key of keys) {
      normalized[key] = row[key];
    }
    hasher.update(JSON.stringify(normalized));
  }
  return hasher.digest('hex');
}

/**
 * Process unlinked audit log rows and extend the hash chain.
 */
export async function computeAuditHashChain(pool: Pool): Promise<{
  processed: number;
  chains_created: number;
  tamper_detected: boolean;
}> {
  const client = await pool.connect();
  let processed = 0;
  let chainsCreated = 0;
  let tamperDetected = false;

  try {
    // Get the last chain record to link from
    const lastChainResult = await client.query(
      `SELECT id, sha256, computed_at
       FROM audit_log_chain
       ORDER BY computed_at DESC
       LIMIT 1`,
    );

    const lastChain = lastChainResult.rows[0] as
      | { id: string; sha256: string; computed_at: string }
      | undefined;

    const prevSha256 = lastChain?.sha256 ?? null;
    const sinceTime = lastChain?.computed_at ?? '1970-01-01T00:00:00Z';

    // Fetch new audit log rows since last chain computation
    const newRows = await client.query(
      `SELECT id, tenant_id, actor_type, actor_id, module, action,
              resource_type, resource_id, occurred_at
       FROM audit_logs
       WHERE occurred_at > $1
       ORDER BY id ASC
       LIMIT 10000`,
      [sinceTime],
    );

    if (newRows.rows.length === 0) {
      return { processed: 0, chains_created: 0, tamper_detected: false };
    }

    processed = newRows.rows.length;

    // Compute hash over the new rows
    const hash = hashRows(newRows.rows as Record<string, unknown>[]);

    // Insert new chain record
    const chainId = require('crypto').randomUUID();
    await client.query(
      `INSERT INTO audit_log_chain (id, row_count, sha256, prev_sha256, computed_at, from_id, to_id)
       VALUES ($1, $2, $3, $4, NOW(), $5, $6)`,
      [
        chainId,
        newRows.rows.length,
        hash,
        prevSha256,
        (newRows.rows[0] as any).id,
        (newRows.rows[newRows.rows.length - 1] as any).id,
      ],
    );
    chainsCreated = 1;

    // Re-verify the previous chain record (tamper detection)
    if (lastChain) {
      const prevRows = await client.query(
        `SELECT id, tenant_id, actor_type, actor_id, module, action,
                resource_type, resource_id, occurred_at
         FROM audit_logs
         WHERE occurred_at <= $1
           AND occurred_at > COALESCE(
             (SELECT computed_at FROM audit_log_chain WHERE sha256 = $2 LIMIT 1),
             '1970-01-01T00:00:00Z'
           )
         ORDER BY id ASC
         LIMIT 10000`,
        [sinceTime, lastChain.sha256],
      );

      if (prevRows.rows.length > 0) {
        const recomputedHash = hashRows(prevRows.rows as Record<string, unknown>[]);

        if (recomputedHash !== lastChain.sha256) {
          tamperDetected = true;

          // Insert tamper alert
          await client.query(
            `INSERT INTO notifications (id, tenant_id, type, title, body, created_at)
             VALUES ($1, NULL, 'security_critical',
                     'AUDIT LOG TAMPERING DETECTED',
                     $2, NOW())`,
            [
              require('crypto').randomUUID(),
              JSON.stringify({
                chain_id: lastChain.id,
                expected_hash: lastChain.sha256,
                recomputed_hash: recomputedHash,
                detected_at: new Date().toISOString(),
              }),
            ],
          );

          console.error(
            `[AUDIT-CHAIN] TAMPER DETECTED! Chain ${lastChain.id}: ` +
            `expected ${lastChain.sha256}, got ${recomputedHash}`,
          );
        }
      }
    }

    return { processed, chains_created: chainsCreated, tamper_detected: tamperDetected };
  } finally {
    client.release();
  }
}

/**
 * Worker job handler for the audit-hash-chain queue.
 */
export async function auditHashChainJob(pool: Pool): Promise<void> {
  console.log('[AUDIT-CHAIN] Computing audit log hash chain...');
  try {
    const result = await computeAuditHashChain(pool);
    console.log(
      `[AUDIT-CHAIN] Done. Processed: ${result.processed}, Chains: ${result.chains_created}, ` +
      `Tamper: ${result.tamper_detected ? 'YES — ALERT FIRED' : 'none'}`,
    );
  } catch (err) {
    console.error('[AUDIT-CHAIN] Fatal error:', err);
    throw err;
  }
}
