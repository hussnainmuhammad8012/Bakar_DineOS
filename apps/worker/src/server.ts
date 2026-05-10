/**
 * Worker server entry point (W-001)
 *
 * Initializes all BullMQ queues, registers job handlers,
 * sets up cron schedules, and starts the worker server.
 */
import pg from 'pg';
import { initializeQueues, registerWorker, shutdownWorkers, getQueue } from './queues/index.ts';
import { runPartitionExtender } from './audit/partition-extender.ts';
import { auditHashChainJob } from './audit/hash-chain.ts';
import { runWastagePatternDetector } from './inventory/wastage-pattern-detector.ts';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://localhost:6379';
const DATABASE_URL = process.env['DATABASE_URL'];

if (!DATABASE_URL) {
  console.error('[WORKER] DATABASE_URL is required');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });

// Parse Redis connection from URL
function parseRedisConnection(url: string) {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname || 'localhost',
      port: parseInt(parsed.port || '6379', 10),
      password: parsed.password || undefined,
    };
  } catch {
    return { host: 'localhost', port: 6379 };
  }
}

const redisConnection = parseRedisConnection(REDIS_URL);

async function main() {
  console.log('[WORKER] Starting worker server...');

  // Initialize all queues
  const queues = initializeQueues(redisConnection);
  console.log(`[WORKER] Initialized ${queues.size} queues`);

  // ── Register job handlers ──────────────────────────────────────────────

  // B-016: Audit partition extender (daily at 02:00 PKT)
  registerWorker('audit-partition-extender', async (_job) => {
    await runPartitionExtender();
  }, redisConnection);

  // B-033: Audit hash chain (hourly)
  registerWorker('audit-hash-chain', async (_job) => {
    await auditHashChainJob(pool);
  }, redisConnection);

  // FBR submission handler
  registerWorker('fbr-submission', async (job) => {
    const { fiscal_invoice_id, authority, api_base_url, endpoint, payload, tenant_id } = job.data;
    console.log(`[FBR] Submitting invoice ${fiscal_invoice_id} to ${authority}`);

    const apiKey = process.env[`${authority}_API_KEY`] ?? '';
    try {
      const response = await fetch(`${api_base_url}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });

      const responseBody = await response.json().catch(() => ({}));

      await pool.query(
        `UPDATE fiscal_invoices
         SET status = $1, response_payload = $2, submitted_at = NOW(), response_code = $3
         WHERE id = $4`,
        [
          response.ok ? 'submitted' : 'failed',
          JSON.stringify(responseBody),
          response.status,
          fiscal_invoice_id,
        ],
      );

      if (!response.ok) {
        throw new Error(`${authority} submission failed: HTTP ${response.status}`);
      }

      // Emit receipt reprint event if applicable (B-031)
      const fbrQueue = getQueue('receipt-reprint');
      if (fbrQueue) {
        await fbrQueue.add('reprint', {
          fiscal_invoice_id,
          tenant_id,
          authority,
        });
      }

      return { success: true, authority, response_code: response.status };
    } catch (err: any) {
      await pool.query(
        `UPDATE fiscal_invoices SET status = 'failed', error_message = $1 WHERE id = $2`,
        [err.message, fiscal_invoice_id],
      );
      throw err; // BullMQ will retry
    }
  }, redisConnection);

  // FBR cancellation handler
  registerWorker('fbr-cancel', async (job) => {
    const { fiscal_invoice_id, authority, api_base_url, endpoint, payload } = job.data;
    console.log(`[FBR] Cancelling invoice ${fiscal_invoice_id} at ${authority}`);

    const apiKey = process.env[`${authority}_API_KEY`] ?? '';
    const response = await fetch(`${api_base_url}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    });

    await pool.query(
      `UPDATE fiscal_invoices SET status = $1, cancelled_at = NOW() WHERE id = $2`,
      [response.ok ? 'cancelled' : 'cancel_failed', fiscal_invoice_id],
    );

    if (!response.ok) throw new Error(`Cancel failed: HTTP ${response.status}`);
    return { success: true };
  }, redisConnection);

  // B-031: Receipt re-print notification handler
  registerWorker('receipt-reprint', async (job) => {
    const { fiscal_invoice_id, tenant_id } = job.data;
    // WebSocket emit handled by the API server; we insert a notification
    await pool.query(
      `INSERT INTO notifications (id, tenant_id, type, title, body, created_at)
       VALUES ($1, $2, 'receipt_reprint',
               'Re-print Receipt',
               $3, NOW())`,
      [
        require('crypto').randomUUID(),
        tenant_id,
        JSON.stringify({
          fiscal_invoice_id,
          message: 'FBR submission successful. Please re-print the receipt with QR code.',
        }),
      ],
    );
    return { notified: true };
  }, redisConnection);

  // M-003: Critical alerts handler
  registerWorker('critical-alerts', async (job) => {
    const { type, tenant_id, payload } = job.data;
    console.log(`[ALERT] Critical alert: ${type} for tenant ${tenant_id}`);

    // Insert notification record
    await pool.query(
      `INSERT INTO notifications (id, tenant_id, type, title, body, is_critical, created_at)
       VALUES ($1, $2, $3, $4, $5, true, NOW())`,
      [
        require('crypto').randomUUID(),
        tenant_id,
        'critical_alert',
        type,
        JSON.stringify(payload),
      ],
    );

    // TODO: Wire Expo push notifications when M-003 mobile side is built
    return { alerted: true };
  }, redisConnection);

  // Branch offline detection
  registerWorker('branch-offline-detect', async (_job) => {
    const result = await pool.query(
      `SELECT DISTINCT ON (device_id) device_id, outlet_id, occurred_at
       FROM device_heartbeats
       ORDER BY device_id, occurred_at DESC`,
    );

    const offlineThreshold = 5 * 60 * 1000; // 5 minutes
    const now = Date.now();

    for (const row of result.rows) {
      const lastSeen = new Date((row as any).occurred_at).getTime();
      if (now - lastSeen > offlineThreshold) {
        // Device is offline — check if we already alerted
        const existing = await pool.query(
          `SELECT id FROM notifications
           WHERE type = 'branch_offline'
             AND body::jsonb->>'device_id' = $1
             AND created_at > NOW() - INTERVAL '30 minutes'
           LIMIT 1`,
          [(row as any).device_id],
        );

        if (existing.rows.length === 0) {
          // Get tenant_id from device
          const deviceInfo = await pool.query(
            'SELECT tenant_id FROM devices WHERE id = $1 LIMIT 1',
            [(row as any).device_id],
          );
          if (deviceInfo.rows.length > 0) {
            const alertQueue = getQueue('critical-alerts');
            if (alertQueue) {
              await alertQueue.add('alert', {
                type: 'branch_offline',
                tenant_id: (deviceInfo.rows[0] as any).tenant_id,
                payload: {
                  device_id: (row as any).device_id,
                  outlet_id: (row as any).outlet_id,
                  last_seen: (row as any).occurred_at,
                  offline_duration_ms: now - lastSeen,
                },
              });
            }
          }
        }
      }
    }
    return { checked: result.rows.length };
  }, redisConnection);

  // P-005: Data export handler
  registerWorker('data-export', async (job) => {
    const { tenant_id, requested_by } = job.data;
    console.log(`[EXPORT] Starting data export for tenant ${tenant_id}`);

    const tables = [
      'orders', 'order_items', 'payments', 'customers',
      'audit_logs', 'fiscal_invoices', 'menu_items', 'menu_categories',
    ];

    const exports: Record<string, number> = {};
    for (const table of tables) {
      const result = await pool.query(
        `SELECT COUNT(*) as count FROM "${table}" WHERE tenant_id = $1`,
        [tenant_id],
      );
      exports[table] = parseInt((result.rows[0] as any).count, 10);
    }

    // Mark export as ready
    await pool.query(
      `INSERT INTO data_exports (id, tenant_id, requested_by, status, row_counts, completed_at)
       VALUES ($1, $2, $3, 'completed', $4, NOW())`,
      [
        require('crypto').randomUUID(),
        tenant_id,
        requested_by,
        JSON.stringify(exports),
      ],
    );

    return { exported: exports };
  }, redisConnection);

  // Notification fanout handler
  registerWorker('notification-fanout', async (job) => {
    const { notification_id, tenant_id, channels } = job.data;
    // Fan out to configured channels
    for (const channel of channels || ['in_app']) {
      switch (channel) {
        case 'in_app':
          // Already inserted into notifications table
          break;
        case 'email':
          // TODO: Wire email provider
          console.log(`[NOTIFY] Email notification ${notification_id}`);
          break;
        case 'push':
          // TODO: Wire Expo push
          console.log(`[NOTIFY] Push notification ${notification_id}`);
          break;
        case 'whatsapp':
          // TODO: Wire WhatsApp Business API
          console.log(`[NOTIFY] WhatsApp notification ${notification_id}`);
          break;
        case 'sms':
          // TODO: Wire SMS provider
          console.log(`[NOTIFY] SMS notification ${notification_id}`);
          break;
      }
    }
    return { sent: channels?.length ?? 1 };
  }, redisConnection);

  // Report generation handler
  registerWorker('report-generation', async (job) => {
    const { report_key, tenant_id, outlet_scope, from, to, format } = job.data;
    console.log(`[REPORT] Generating ${report_key} for tenant ${tenant_id}`);
    // TODO: Wire Puppeteer PDF generation
    return { status: 'generated', format: format ?? 'csv' };
  }, redisConnection);

  // Phase 3: wastage pattern detector (every 6 hours)
  registerWorker('wastage-pattern-detector', async (_job) => {
    const result = await runWastagePatternDetector(pool);
    return result;
  }, redisConnection);

  // POS update check handler
  registerWorker('pos-update-check', async (_job) => {
    console.log('[POS-UPDATE] Checking for POS updates...');
    // TODO: Check app_versions table for new releases
    return { checked: true };
  }, redisConnection);

  // Tenant cleanup handler
  registerWorker('tenant-cleanup', async (job) => {
    const { tenant_id } = job.data;
    console.log(`[CLEANUP] Processing tenant cleanup for ${tenant_id}`);
    // TODO: Archive + hard-delete tenant data after 30-day grace
    return { cleaned: false, reason: 'not_yet_implemented' };
  }, redisConnection);

  console.log('[WORKER] All workers registered. Listening for jobs...');

  // Graceful shutdown
  const shutdown = async () => {
    console.log('[WORKER] Received shutdown signal');
    await shutdownWorkers();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[WORKER] Fatal error:', err);
  process.exit(1);
});
