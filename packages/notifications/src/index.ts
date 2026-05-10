/**
 * @pos/notifications
 * 
 * Part 17 — Notification System
 */
import { Queue } from 'bullmq';
import type pg from 'pg';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'danger' | 'critical';
export type NotificationChannel = 'in_app' | 'push' | 'whatsapp' | 'sms' | 'email';

export interface DispatchParams {
  tenant_id: string;
  outlet_id?: string;
  recipient_user_id?: string;
  recipient_role_key?: string;
  event_key: string;
  severity: NotificationSeverity;
  title_en: string;
  title_ur?: string;
  body_en: string;
  body_ur?: string;
  action_url?: string;
  resource_type?: string;
  resource_id?: string;
  data?: Record<string, any>;
}

// BullMQ Queues for external delivery
const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

export const pushQueue = new Queue('mobile-push', { connection });
export const whatsappQueue = new Queue('whatsapp-send', { connection });
export const smsQueue = new Queue('sms-send', { connection });
export const emailQueue = new Queue('email-send', { connection });

export class NotificationService {
  constructor(private pool: pg.Pool) {}

  /**
   * Dispatches a notification.
   * 1. Inserts into `notifications` table.
   * 2. Inserts into `event_outbox` for in-app delivery.
   * 3. Evaluates recipient preferences.
   * 4. Enqueues to BullMQ for external channels (Push, WhatsApp, SMS, Email).
   */
  async dispatch(params: DispatchParams, tx?: pg.PoolClient) {
    const client = tx || await this.pool.connect();
    
    try {
      if (!tx) await client.query('BEGIN');

      // 1. Insert Notification
      const { rows: [notif] } = await client.query(`
        INSERT INTO notifications (
          tenant_id, outlet_id, recipient_user_id, recipient_role_key,
          event_key, severity, title_en, title_ur, body_en, body_ur,
          action_url, resource_type, resource_id, data
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING id
      `, [
        params.tenant_id, params.outlet_id || null, params.recipient_user_id || null, params.recipient_role_key || null,
        params.event_key, params.severity, params.title_en, params.title_ur || null, params.body_en, params.body_ur || null,
        params.action_url || null, params.resource_type || null, params.resource_id || null, JSON.stringify(params.data || {})
      ]);

      const notificationId = notif.id;

      // 2. Insert In-App WebSocket Event (always done for realtime delivery)
      await client.query(`
        INSERT INTO event_outbox (tenant_id, outlet_id, topic, payload)
        VALUES ($1, $2, $3, $4)
      `, [
        params.tenant_id, 
        params.outlet_id || null, 
        'notification:new', 
        JSON.stringify({ notification_id: notificationId, ...params })
      ]);

      // 3. Resolve external channels if this targets a specific user
      // Note: If recipient_role_key is used, a background worker should expand users and enqueue.
      // For MVP, we handle direct user targeting here.
      if (params.recipient_user_id) {
        const { rows: [prefs] } = await client.query(`
          SELECT default_channels, per_event, quiet_hours_start_pkt, quiet_hours_end_pkt
          FROM notification_preferences
          WHERE user_id = $1 AND tenant_id = $2
        `, [params.recipient_user_id, params.tenant_id]);

        let channels: NotificationChannel[] = prefs?.default_channels || ['in_app', 'push'];

        // Apply per-event overrides
        if (prefs?.per_event && prefs.per_event[params.event_key]) {
          channels = prefs.per_event[params.event_key];
        }

        // Critical bypasses quiet hours and forces push + whatsapp + sms
        const isCritical = params.severity === 'critical';
        if (isCritical) {
          channels = Array.from(new Set([...channels, 'push', 'whatsapp', 'sms'])) as NotificationChannel[];
        }

        // Quiet hours check (simplified logic)
        const inQuietHours = false; // Add actual time math against PKT timezone here
        
        // 4. Enqueue External Channels
        const enqueueJobs = [];
        
        if (channels.includes('push') && (!inQuietHours || isCritical)) {
          enqueueJobs.push(pushQueue.add('send', { notification_id: notificationId }));
        }
        if (channels.includes('whatsapp') && (!inQuietHours || isCritical)) {
          enqueueJobs.push(whatsappQueue.add('send', { notification_id: notificationId }));
        }
        if (channels.includes('sms') && (!inQuietHours || isCritical)) {
          enqueueJobs.push(smsQueue.add('send', { notification_id: notificationId }));
        }
        if (channels.includes('email') && (!inQuietHours || isCritical)) {
          enqueueJobs.push(emailQueue.add('send', { notification_id: notificationId }));
        }

        await Promise.all(enqueueJobs);
      } else if (params.recipient_role_key) {
         // TODO: Fan-out logic for role-based notifications (requires fetching all users with role)
         // Often done asynchronously by enqueuing a fan-out job to avoid blocking the main transaction.
      }

      if (!tx) await client.query('COMMIT');
      return notificationId;
    } catch (err) {
      if (!tx) await client.query('ROLLBACK');
      throw err;
    } finally {
      if (!tx) client.release();
    }
  }
}
