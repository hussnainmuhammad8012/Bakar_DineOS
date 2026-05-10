/**
 * apps/worker/src/security/anti-fraud-worker.ts
 *
 * Part 13.5 — Anti-Fraud Controls (background analysis)
 *
 * Jobs:
 *   1. Cash drawer anomaly detection (unauthorized opens).
 *   2. High-void rate per shift.
 *   3. Large discount alerts.
 *   4. Out-of-hours order flagging.
 *
 * Each runs as a scheduled BullMQ repeatable job.
 */
import { Worker, Queue, type Job } from 'bullmq';
import pg from 'pg';

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 5 });

export const antiFraudQueue = new Queue('anti-fraud', { connection });

interface FraudCheckJob {
  type: 'cash_drawer_anomaly' | 'high_void_rate' | 'large_discount' | 'out_of_hours';
  tenant_id: string;
  outlet_id: string;
  business_day_id?: string;
  params?: Record<string, unknown>;
}

export function startAntiFraudWorker() {
  const worker = new Worker<FraudCheckJob>(
    'anti-fraud',
    async (job: Job<FraudCheckJob>) => {
      const { type, tenant_id, outlet_id, business_day_id } = job.data;

      switch (type) {
        case 'cash_drawer_anomaly':
          await detectCashDrawerAnomalies(tenant_id, outlet_id);
          break;
        case 'high_void_rate':
          await detectHighVoidRate(tenant_id, outlet_id, business_day_id || '');
          break;
        case 'large_discount':
          // Handled at order creation time (real-time), this is a sweep for missed ones
          await sweepLargeDiscounts(tenant_id, outlet_id);
          break;
        case 'out_of_hours':
          await flagOutOfHoursOrders(tenant_id, outlet_id);
          break;
      }
    },
    { connection, concurrency: 3 }
  );

  worker.on('failed', (job, err) => {
    console.error(`[AntiFraud Worker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

/**
 * Cash drawer anomaly: opens not associated with a payment or cash_book_entry
 * within ±10 seconds are flagged 'unauthorized'.
 * Plan 13.5: "WebSocket cash_drawer:unauthorized_open to owner mobile push immediately"
 */
async function detectCashDrawerAnomalies(tenantId: string, outletId: string): Promise<void> {
  // Find drawer opens in the last hour that have no associated payment
  const { rows: opens } = await pool.query(`
    SELECT cde.id, cde.occurred_at, cde.user_id, cde.device_id
    FROM cash_drawer_events cde
    WHERE cde.tenant_id = $1 AND cde.outlet_id = $2
      AND cde.is_authorized = true
      AND cde.occurred_at > now() - interval '1 hour'
      AND NOT EXISTS (
        SELECT 1 FROM payments p
        WHERE p.tenant_id = $1
          AND p.created_at BETWEEN cde.occurred_at - interval '10 seconds' AND cde.occurred_at + interval '10 seconds'
      )
      AND NOT EXISTS (
        SELECT 1 FROM cash_book_entries cb
        WHERE cb.tenant_id = $1
          AND cb.occurred_at BETWEEN cde.occurred_at - interval '10 seconds' AND cde.occurred_at + interval '10 seconds'
      )
  `, [tenantId, outletId]);

  for (const open of opens) {
    // Mark as unauthorized
    await pool.query(
      `UPDATE cash_drawer_events SET is_authorized = false WHERE id = $1`,
      [open.id]
    );

    // Write audit log
    await pool.query(`
      INSERT INTO audit_logs (tenant_id, actor_type, actor_id, outlet_id, module, action, resource_type, resource_id, metadata)
      VALUES ($1, 'system', $2, $3, 'security', 'cash_drawer:unauthorized_open', 'cash_drawer_event', $4, $5)
    `, [tenantId, open.user_id, outletId, open.id, JSON.stringify({
      device_id: open.device_id,
      occurred_at: open.occurred_at,
    })]);

    // Insert notification for owner
    await pool.query(`
      INSERT INTO notifications (tenant_id, target_user_id, type, title, body, metadata)
      VALUES ($1, NULL, 'alert', 'Unauthorized Cash Drawer Open',
        'Cash drawer opened without payment at ' || $2::text, $3)
      ON CONFLICT DO NOTHING
    `, [tenantId, open.occurred_at, JSON.stringify({
      outlet_id: outletId,
      event_id: open.id,
      severity: 'high',
    })]);
  }
}

/**
 * High void rate: voided_total / gross_total per shift.
 * Plan 13.5: "> tenant's high_void_alert_pct → alert chain triggers"
 */
async function detectHighVoidRate(tenantId: string, outletId: string, businessDayId: string): Promise<void> {
  const { rows } = await pool.query(`
    SELECT
      o.cashier_user_id,
      SUM(CASE WHEN o.status = 'voided' THEN o.total_pkr ELSE 0 END) AS voided_total,
      SUM(o.total_pkr) AS gross_total
    FROM orders o
    WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.business_day_id = $3
    GROUP BY o.cashier_user_id
    HAVING SUM(o.total_pkr) > 0
  `, [tenantId, outletId, businessDayId]);

  for (const row of rows) {
    const voidRate = Number(row.voided_total) / Number(row.gross_total);
    // Default threshold 10%; in production, read from client_settings
    const threshold = 0.10;

    if (voidRate > threshold) {
      await pool.query(`
        INSERT INTO audit_logs (tenant_id, actor_type, actor_id, outlet_id, module, action, metadata)
        VALUES ($1, 'system', $2, $3, 'security', 'high_void_rate_detected', $4)
      `, [tenantId, row.cashier_user_id, outletId, JSON.stringify({
        void_rate: (voidRate * 100).toFixed(1) + '%',
        voided_total: row.voided_total,
        gross_total: row.gross_total,
        business_day_id: businessDayId,
      })]);
    }
  }
}

async function sweepLargeDiscounts(tenantId: string, outletId: string): Promise<void> {
  // Sweep last 24h for orders with unusually large discounts
  const { rows } = await pool.query(`
    SELECT o.id, o.cashier_user_id, od.value AS discount_value, od.discount_type
    FROM orders o
    JOIN order_discounts od ON od.order_id = o.id AND od.tenant_id = o.tenant_id
    WHERE o.tenant_id = $1 AND o.outlet_id = $2
      AND o.created_at > now() - interval '24 hours'
      AND od.value > 1000
  `, [tenantId, outletId]);

  for (const row of rows) {
    await pool.query(`
      INSERT INTO audit_logs (tenant_id, actor_type, actor_id, outlet_id, module, action, resource_type, resource_id, metadata)
      VALUES ($1, 'system', $2, $3, 'security', 'large_discount_alert', 'order', $4, $5)
    `, [tenantId, row.cashier_user_id, outletId, row.id, JSON.stringify({
      discount_value: row.discount_value,
      discount_type: row.discount_type,
    })]);
  }
}

async function flagOutOfHoursOrders(tenantId: string, outletId: string): Promise<void> {
  // Orders outside operating hours in the last 24h
  const { rows } = await pool.query(`
    SELECT o.id, o.created_at, o.cashier_user_id
    FROM orders o
    WHERE o.tenant_id = $1 AND o.outlet_id = $2
      AND o.created_at > now() - interval '24 hours'
      AND NOT EXISTS (
        SELECT 1 FROM outlet_operating_hours ooh
        WHERE ooh.outlet_id = o.outlet_id
          AND ooh.day_of_week = EXTRACT(DOW FROM o.created_at AT TIME ZONE 'Asia/Karachi')::int
          AND (o.created_at AT TIME ZONE 'Asia/Karachi')::time
              BETWEEN ooh.open_time AND ooh.close_time
      )
  `, [tenantId, outletId]);

  for (const row of rows) {
    await pool.query(`
      INSERT INTO audit_logs (tenant_id, actor_type, actor_id, outlet_id, module, action, resource_type, resource_id, metadata)
      VALUES ($1, 'system', $2, $3, 'security', 'out_of_hours_order', 'order', $4, $5)
    `, [tenantId, row.cashier_user_id, outletId, row.id, JSON.stringify({
      created_at: row.created_at,
    })]);
  }
}
