/**
 * Notifications domain schema — plan Part 17
 * Tables: notifications, notification_preferences,
 *         notification_dispatch_logs, whatsapp_templates, whatsapp_notification_logs
 */
import {
  pgTable, pgEnum, uuid, text, boolean,
  timestamp, jsonb, numeric,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const notificationSeverityEnum = pgEnum('notification_severity', [
  'info','success','warning','danger','critical',
]);
export const notificationChannelEnum = pgEnum('notification_channel', [
  'in_app','push','whatsapp','sms','email',
]);

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id'),
  recipientUserId: uuid('recipient_user_id'),
  recipientRoleKey: text('recipient_role_key'),
  eventKey: text('event_key').notNull(),
  severity: notificationSeverityEnum('severity').notNull(),
  titleEn: text('title_en').notNull(),
  titleUr: text('title_ur'),
  bodyEn: text('body_en').notNull(),
  bodyUr: text('body_ur'),
  actionUrl: text('action_url'),
  resourceType: text('resource_type'),
  resourceId: text('resource_id'),
  data: jsonb('data').notNull().default(sql`'{}'`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  readAt: timestamp('read_at', { withTimezone: true }),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
});

export const notificationPreferences = pgTable('notification_preferences', {
  userId: uuid('user_id').primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  defaultChannels: notificationChannelEnum('default_channels').array().notNull().default(sql`ARRAY['in_app','push']::notification_channel[]`),
  perEvent: jsonb('per_event').notNull().default(sql`'{}'`),
  quietHoursStartPkt: text('quiet_hours_start_pkt'),
  quietHoursEndPkt: text('quiet_hours_end_pkt'),
  pushToken: text('push_token'),
  pushTokenPlatform: text('push_token_platform'),
  pushTokenUpdatedAt: timestamp('push_token_updated_at', { withTimezone: true }),
  whatsappNumber: text('whatsapp_number'),
  smsNumber: text('sms_number'),
  email: text('email'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const notificationDispatchLogs = pgTable('notification_dispatch_logs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  notificationId: uuid('notification_id').notNull(),
  channel: notificationChannelEnum('channel').notNull(),
  attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().default(sql`now()`),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  providerMessageId: text('provider_message_id'),
  ok: boolean('ok').notNull(),
  error: text('error'),
  costPkr: numeric('cost_pkr', { precision: 10, scale: 4 }),
});

export const whatsappTemplates = pgTable('whatsapp_templates', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id'),
  templateKey: text('template_key').notNull(),
  language: text('language').notNull(),
  metaTemplateName: text('meta_template_name').notNull(),
  metaTemplateStatus: text('meta_template_status').notNull(),
  variablesSchema: jsonb('variables_schema').notNull(),
  preview: text('preview'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const whatsappNotificationLogs = pgTable('whatsapp_notification_logs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  recipientPhone: text('recipient_phone').notNull(),
  templateKey: text('template_key').notNull(),
  variables: jsonb('variables').notNull(),
  metaMessageId: text('meta_message_id'),
  status: text('status').notNull().default('queued'),
  failureCode: text('failure_code'),
  failureReason: text('failure_reason'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  readAt: timestamp('read_at', { withTimezone: true }),
  costPkr: numeric('cost_pkr', { precision: 10, scale: 4 }),
});


