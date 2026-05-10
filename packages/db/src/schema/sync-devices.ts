/**
 * Sync & Devices domain schema — plan Part 2.x + Part 5
 * Tables: sync_sessions, conflict_logs, sync_idempotency_keys
 */
import {
  pgTable, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, bigserial,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const syncSessions = pgTable('sync_sessions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  deviceId: uuid('device_id').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  pushRecordsSent: integer('push_records_sent').notNull().default(0),
  pushRecordsAccepted: integer('push_records_accepted').notNull().default(0),
  pushRecordsConflicted: integer('push_records_conflicted').notNull().default(0),
  pushRecordsRejected: integer('push_records_rejected').notNull().default(0),
  pullRecordsReceived: integer('pull_records_received').notNull().default(0),
  bytesPushed: text('bytes_pushed').notNull().default('0'),
  bytesPulled: text('bytes_pulled').notNull().default('0'),
  startingHlc: text('starting_hlc'),
  endingHlc: text('ending_hlc'),
  networkQuality: text('network_quality'),
  errorSummary: text('error_summary'),
});

export const conflictLogs = pgTable('conflict_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  tenantId: uuid('tenant_id').notNull(),
  syncSessionId: uuid('sync_session_id').notNull(),
  tableName: text('table_name').notNull(),
  recordId: text('record_id').notNull(),
  deviceHlc: text('device_hlc').notNull(),
  serverHlc: text('server_hlc').notNull(),
  resolution: text('resolution').notNull(),
  devicePayload: jsonb('device_payload'),
  serverPayload: jsonb('server_payload'),
  resolvedPayload: jsonb('resolved_payload'),
  resolvedBy: uuid('resolved_by'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const syncIdempotencyKeys = pgTable('sync_idempotency_keys', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  deviceId: uuid('device_id').notNull(),
  tableName: text('table_name').notNull(),
  recordId: text('record_id').notNull(),
  hlc: text('hlc').notNull(),
  responseJson: jsonb('response_json').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});


