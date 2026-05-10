/**
 * apps/worker/src/delivery/outbound-worker.ts
 *
 * BullMQ worker for asynchronously notifying third-party platforms of order status changes.
 * Plan 12.2: "Our worker emits them on: order:accepted, order:ready, order:picked_up, order:cancelled_by_us"
 */
import { Worker, Queue, type Job } from 'bullmq';
import pg from 'pg';
import { getCareemToken, type OutboundCallbackJob, type OutboundEvent, type ThirdPartyPlatform } from '@pos/delivery';

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 10 });

export const deliveryOutboundQueue = new Queue('delivery-outbound', { connection });

export function startDeliveryOutboundWorker() {
  const worker = new Worker<OutboundCallbackJob>(
    'delivery-outbound',
    async (job: Job<OutboundCallbackJob>) => {
      const { platform, tenant_id, outlet_id, event, external_order_id, cancel_reason, delivery_id } = job.data;

      // Ensure platform supports callbacks
      if (platform === 'own_fleet' || platform === 'other') return;

      // 1. Mark as running
      await pool.query(`UPDATE platform_callback_log SET status = 'queued', attempts = attempts + 1 WHERE delivery_id = $1 AND event = $2`, [delivery_id, event]);

      // 2. Fetch platform config for credentials
      const { rows } = await pool.query(`
        SELECT encrypted_api_key, encrypted_api_secret, is_enabled 
        FROM third_party_platform_configs 
        WHERE tenant_id = $1 AND outlet_id = $2 AND platform = $3
      `, [tenant_id, outlet_id, platform]);

      if (!rows.length || !rows[0].is_enabled) {
        throw new Error(`Platform config not found or disabled for ${platform}`);
      }

      const apiKey = rows[0].encrypted_api_key; // Assuming decryption wrapper handles this transparently in a real app
      const apiSecret = rows[0].encrypted_api_secret;

      let success = false;
      let errorReason = '';

      try {
        if (platform === 'foodpanda') {
          success = await notifyFoodpanda(apiKey, event, external_order_id, cancel_reason);
        } else if (platform === 'careem') {
          success = await notifyCareem(tenant_id, outlet_id, apiKey, apiSecret, event, external_order_id, cancel_reason);
        } else if (platform === 'cheetay') {
          success = await notifyCheetay(apiKey, event, external_order_id, cancel_reason);
        }

        if (success) {
          await pool.query(`UPDATE platform_callback_log SET status = 'sent', sent_at = now() WHERE delivery_id = $1 AND event = $2`, [delivery_id, event]);
        } else {
          throw new Error('HTTP request failed (non-200 status)');
        }

      } catch (err: any) {
        await pool.query(`UPDATE platform_callback_log SET last_error = $1 WHERE delivery_id = $2 AND event = $3`, [err.message, delivery_id, event]);
        throw err; // Trigger BullMQ retry
      }
    },
    {
      connection,
      concurrency: 5,
    }
  );

  worker.on('failed', async (job, err) => {
    if (job && job.attemptsMade >= (job.opts.attempts || 1)) {
      // Mark abandoned in DB if all retries exhausted
      await pool.query(`UPDATE platform_callback_log SET status = 'abandoned' WHERE delivery_id = $1 AND event = $2`, [job.data.delivery_id, job.data.event]);
    }
  });

  return worker;
}

// ─── API Clients (Stubs) ──────────────────────────────────────────────────

async function notifyFoodpanda(apiKey: string, event: OutboundEvent, externalId: string, cancelReason?: string): Promise<boolean> {
  const FBR_API_BASE = 'https://api.foodpanda.pk/v1'; // Example
  const pathMap: Record<OutboundEvent, string> = {
    accept: 'accept',
    ready: 'ready',
    picked_up: 'picked_up',
    cancel: 'cancel'
  };

  const body = event === 'cancel' ? { reason: cancelReason || 'Store cancelled' } : undefined;

  const res = await fetch(`${FBR_API_BASE}/orders/${externalId}/${pathMap[event]}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(8000)
  });

  return res.ok;
}

async function notifyCareem(tenantId: string, outletId: string, clientId: string, clientSecret: string, event: OutboundEvent, externalId: string, cancelReason?: string): Promise<boolean> {
  const CAREEM_API_BASE = 'https://api.careem.com/merchant'; // Example
  
  // 1. Get Token (cached)
  const token = await getCareemToken({
    api_base: CAREEM_API_BASE,
    client_id: clientId,
    client_secret: clientSecret,
    outlet_id: outletId
  });

  const pathMap: Record<OutboundEvent, string> = {
    accept: 'accepted',
    ready: 'food_ready',
    picked_up: 'picked_up',
    cancel: 'cancelled'
  };

  const body = event === 'cancel' ? { cancel_reason: cancelReason || 'Store cancelled' } : undefined;

  const res = await fetch(`${CAREEM_API_BASE}/orders/${externalId}/status`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: pathMap[event], ...body }),
    signal: AbortSignal.timeout(8000)
  });

  return res.ok;
}

async function notifyCheetay(apiKey: string, event: OutboundEvent, externalId: string, cancelReason?: string): Promise<boolean> {
  // Similar REST JSON call...
  return true; 
}
