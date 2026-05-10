/**
 * apps/worker/src/compliance/reconnect-flush.ts
 *
 * Part 10.1 — Batch flush on reconnect.
 *
 * Called when a device heartbeat is received (from socket.io reconnect event
 * or polling). Scans for queued/retry-pending FBR jobs for the tenant and
 * re-enqueues them with concurrency 5.
 */
import { fbrQueue } from './fbr-worker.ts';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 3 });

export async function flushPendingFbrOnReconnect(tenantId: string, outletId: string) {
  const { rows } = await pool.query<{
    id: string; outlet_id: string;
  }>(`
    SELECT id, outlet_id FROM fiscal_invoices
    WHERE tenant_id = $1
      AND (outlet_id = $2 OR $2 IS NULL)
      AND status IN ('queued', 'retry_pending', 'pending_local')
      AND (next_retry_at IS NULL OR next_retry_at <= now())
    ORDER BY created_at ASC
    LIMIT 100
  `, [tenantId, outletId]);

  for (const row of rows) {
    await fbrQueue.add('submit', {
      fiscal_invoice_id: row.id,
      tenant_id:         tenantId,
      outlet_id:         row.outlet_id,
    }, { priority: 1 });
  }

  return rows.length;
}
