/**
 * apps/worker/src/notifications/delivery-worker.ts
 *
 * Part 17 — Notification System (BullMQ Workers for external channels)
 */
import { Worker, type Job } from 'bullmq';
import pg from 'pg';
import { logger } from '@pos/logger';

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 5 });

interface NotificationJob {
  notification_id: string;
}

export function startNotificationDeliveryWorkers() {
  logger.info('Starting Notification Delivery Workers...');

  // 1. Mobile Push (Expo Push / FCM)
  const pushWorker = new Worker<NotificationJob>(
    'mobile-push',
    async (job: Job<NotificationJob>) => {
      const { notification_id } = job.data;
      // Fetch user's push token from `notification_preferences`
      // For MVP simulation, just log it.
      await logDispatch(notification_id, 'push', true, null);
    },
    { connection, concurrency: 10 }
  );

  // 2. WhatsApp (Meta Cloud API)
  const whatsappWorker = new Worker<NotificationJob>(
    'whatsapp-send',
    async (job: Job<NotificationJob>) => {
      const { notification_id } = job.data;
      // Fetch user's whatsapp_number, format template, call Meta API.
      // Insert into whatsapp_notification_logs for accounting.
      await logDispatch(notification_id, 'whatsapp', true, null);
    },
    { connection, concurrency: 5, limiter: { max: 15, duration: 1000 } } // rate limit Meta API
  );

  // 3. SMS (JazzCash/Telenor BSMS)
  const smsWorker = new Worker<NotificationJob>(
    'sms-send',
    async (job: Job<NotificationJob>) => {
      const { notification_id } = job.data;
      // Fetch user's sms_number, format body, call SMS provider API.
      await logDispatch(notification_id, 'sms', true, null);
    },
    { connection, concurrency: 5 }
  );

  // 4. Email (Resend)
  const emailWorker = new Worker<NotificationJob>(
    'email-send',
    async (job: Job<NotificationJob>) => {
      const { notification_id } = job.data;
      // Fetch user's email, render HTML template, call Resend API.
      await logDispatch(notification_id, 'email', true, null);
    },
    { connection, concurrency: 5 }
  );

  return [pushWorker, whatsappWorker, smsWorker, emailWorker];
}

async function logDispatch(
  notification_id: string,
  channel: string,
  ok: boolean,
  error: string | null
) {
  try {
    await pool.query(`
      INSERT INTO notification_dispatch_logs (notification_id, channel, ok, error, delivered_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [notification_id, channel, ok, error, ok ? new Date() : null]);
  } catch (err) {
    logger.error({ err, notification_id, channel }, 'Failed to log notification dispatch');
  }
}
