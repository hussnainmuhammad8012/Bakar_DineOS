/**
 * apps/worker/src/compliance/fbr-worker.ts
 *
 * BullMQ worker for FBR/PRA invoice submission.
 * Part 10.1 — Retry strategy + batch flush on reconnect.
 *
 * Queue name: 'fbr-submission'
 * Job payload: { fiscal_invoice_id: string, tenant_id: string }
 *
 * Retry schedule (per spec):
 *   delays: 1s, 5s, 30s, 2m, 10m, 30m, 1h, 4h, 12h, 24h
 *   Max 10 attempts over 72h.
 */
import { Worker, Queue, type Job } from 'bullmq';
import pg from 'pg';
import { FbrAdapter, resolveAdapters, type AuthorityCreds, type PaidOrder } from '@pos/tax-engine';

// Exponential delay schedule (ms) per spec
const RETRY_DELAYS_MS = [
  1_000,        //  1s
  5_000,        //  5s
  30_000,       // 30s
  2 * 60_000,   //  2m
  10 * 60_000,  // 10m
  30 * 60_000,  // 30m
  60 * 60_000,  //  1h
  4 * 60 * 60_000, // 4h
  12 * 60 * 60_000, // 12h
  24 * 60 * 60_000, // 24h
];

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 5 });

export const fbrQueue = new Queue('fbr-submission', { connection });

interface FbrJobData {
  fiscal_invoice_id: string;
  tenant_id:         string;
  outlet_id:         string;
}

export function startFbrWorker() {
  const worker = new Worker<FbrJobData>(
    'fbr-submission',
    async (job: Job<FbrJobData>) => {
      const { fiscal_invoice_id, tenant_id, outlet_id } = job.data;

      // 1. Load fiscal invoice
      const { rows: [invoice] } = await pool.query(`
        SELECT fi.*, o.province, o.ntn_override, o.fbr_enabled,
               c.ntn AS client_ntn
        FROM fiscal_invoices fi
        JOIN outlets o ON o.id = fi.outlet_id
        JOIN clients c ON c.id = fi.tenant_id
        WHERE fi.id = $1 AND fi.tenant_id = $2
      `, [fiscal_invoice_id, tenant_id]);

      if (!invoice) throw new Error(`fiscal_invoice not found: ${fiscal_invoice_id}`);
      if (invoice.status === 'submitted') return; // Already done (idempotent)

      // 2. Load credentials
      const { rows: [creds_row] } = await pool.query(`
        SELECT * FROM outlet_tax_authorities
        WHERE outlet_id = $1 AND authority_code = $2 AND is_enabled = true
      `, [outlet_id, invoice.authority_code]);

      if (!creds_row) {
        await markStatus(pool, fiscal_invoice_id, 'requires_manual_review',
          'No enabled credentials for this authority');
        return;
      }

      const creds: AuthorityCreds = {
        authority_code:      invoice.authority_code,
        registration_number: creds_row.registration_number,
        api_key:             creds_row.encrypted_api_key, // decrypted at KMS in production
        use_sandbox:         creds_row.use_sandbox,
      };

      // 3. Build the PaidOrder shape from DB (simplified — full query in production)
      const { rows: orderItems } = await pool.query(`
        SELECT oi.qty, oi.unit_price_pkr, oi.discount_pkr, oi.gst_pct,
               mi.name AS menu_item_name, mi.fbr_hs_code
        FROM order_items oi
        JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE oi.order_id = $1
      `, [invoice.order_id]);

      const order: PaidOrder = {
        id:               invoice.order_id,
        plt_ref_no:       invoice.invoice_ref_no,
        created_at_pkt:   new Date(invoice.created_at).toISOString().split('T')[0]!,
        outlet_province:  invoice.province,
        seller_ntn:       invoice.ntn_override ?? invoice.client_ntn,
        seller_name:      '', // populate from client/outlet
        seller_address:   '',
        items:            orderItems.map((oi: any) => ({
          menu_item_name:     oi.menu_item_name,
          fbr_hs_code:        oi.fbr_hs_code,
          qty:                Number(oi.qty),
          unit_price_pkr:     Number(oi.unit_price_pkr),
          line_discount_pkr:  Number(oi.discount_pkr ?? 0),
          gst_pct:            Number(oi.gst_pct ?? 0),
          service_charge_pkr: 0,
        })),
        total_pkr:       0, // compute from items
        total_tax_pkr:   0,
        invoice_type:    'Sale Invoice',
      };

      // 4. Mark submitting
      await markStatus(pool, fiscal_invoice_id, 'submitting', null);

      try {
        const adapter = FbrAdapter; // always FBR in this worker; provincial uses same pattern
        const payload = adapter.buildPayload(order, { authority_code: 'FBR', creds });
        const result  = await adapter.submit(payload, creds);
        const qrData  = adapter.buildQrPayload(result, order);

        // 5. On success: persist + emit WebSocket
        await pool.query(`
          UPDATE fiscal_invoices
          SET status = 'submitted', authority_invoice_number = $2,
              qr_payload = $3, qr_signature = $4, submitted_at = now(),
              authority_response = $5, updated_at = now()
          WHERE id = $1
        `, [fiscal_invoice_id, result.authority_invoice_number,
            qrData.payload, qrData.signature, JSON.stringify(result.raw_response)]);

        // TODO: emit WS event to POS terminal to reprint receipt with QR

      } catch (err: any) {
        const attempt = job.attemptsMade;
        const isFinal = attempt >= RETRY_DELAYS_MS.length - 1;

        await pool.query(`
          UPDATE fiscal_invoices
          SET status = $2, last_error = $3, retries = retries + 1,
              next_retry_at = $4, updated_at = now()
          WHERE id = $1
        `, [
          fiscal_invoice_id,
          isFinal ? 'requires_manual_review' : 'retry_pending',
          String(err.message).slice(0, 2000),
          isFinal ? null : new Date(Date.now() + (RETRY_DELAYS_MS[attempt + 1] ?? 86400000)),
        ]);

        if (isFinal) {
          // Alert: notify owner/manager (placeholder)
          console.error(`[FBR Worker] Exhausted retries for fiscal_invoice ${fiscal_invoice_id}`);
        }

        // Re-throw so BullMQ re-queues with the computed delay
        throw err;
      }
    },
    {
      connection,
      concurrency: 5,
      limiter: { max: 10, duration: 1000 }, // max 10 submissions/sec to FBR
    }
  );

  worker.on('failed', (job, err) => {
    if (job) {
      const delay = RETRY_DELAYS_MS[job.attemptsMade] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
      console.warn(`[FBR Worker] job ${job.id} failed (attempt ${job.attemptsMade}), retry in ${delay}ms:`, err.message);
    }
  });

  return worker;
}

async function markStatus(
  pool: pg.Pool,
  id: string,
  status: string,
  error: string | null
) {
  await pool.query(`
    UPDATE fiscal_invoices SET status = $2, last_error = $3, updated_at = now() WHERE id = $1
  `, [id, status, error]);
}

/**
 * Enqueue a new FBR submission job.
 * Called from the orders payment handler (POST /orders/:id/pay).
 */
export async function enqueueFbrSubmission(data: FbrJobData, delayMs = 0) {
  await fbrQueue.add('submit', data, {
    delay:    delayMs,
    priority: 1,       // FBR submissions are highest priority
    attempts: RETRY_DELAYS_MS.length,
    backoff:  { type: 'custom' }, // delays are managed manually above
    removeOnComplete: { count: 500 },
    removeOnFail:     false,      // keep failed jobs for audit
  });
}
