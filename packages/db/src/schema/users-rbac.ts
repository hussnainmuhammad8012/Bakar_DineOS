/**
 * Users & RBAC domain schema — plan Parts 2.5, 4.4, 4.5
 * Tables: users, permissions, role_permission_sets, user_permission_overrides,
 *         user_login_restrictions, user_shift_sessions, pin_override_logs,
 *         blocked_users_log, legal_acceptances
 */
import {
  pgTable, uuid, text, boolean, integer, smallint,
  timestamp, jsonb, date, numeric
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  email: text('email'),
  phone: text('phone'),
  fullName: text('full_name').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  passwordHash: text('password_hash'),
  pinHash: text('pin_hash'),
  preferredLocale: text('preferred_locale').notNull().default('en-PK'),
  isActive: boolean('is_active').notNull().default(true),
  isBlocked: boolean('is_blocked').notNull().default(false),
  blockedAt: timestamp('blocked_at', { withTimezone: true }),
  blockedBy: uuid('blocked_by'),
  blockReason: text('block_reason'),
  pinLockedUntil: timestamp('pin_locked_until', { withTimezone: true }),
  pinFailedCount: smallint('pin_failed_count').notNull().default(0),
  passwordFailedCount: smallint('password_failed_count').notNull().default(0),
  twoFaEnabled: boolean('two_fa_enabled').notNull().default(false),
  twoFaSecret: text('two_fa_secret'),
  twoFaRequired: boolean('two_fa_required').notNull().default(false),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  lastLoginIp: text('last_login_ip'),
  mustChangePin: boolean('must_change_pin').notNull().default(false),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  deletedBy: uuid('deleted_by'),
  deletedReason: text('deleted_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const permissions = pgTable('permissions', {
  key: text('key').primaryKey(),
  displayName: text('display_name').notNull(),
  description: text('description'),
  module: text('module').notNull(),
  isSensitive: boolean('is_sensitive').notNull().default(false),
});

export const rolePermissionSets = pgTable('role_permission_sets', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  roleKey: text('role_key').notNull(),
  displayName: text('display_name').notNull(),
  isSystem: boolean('is_system').notNull().default(false),
  isEnabled: boolean('is_enabled').notNull().default(true),
  permissionKeys: text('permission_keys').array().notNull(),
  appliesToArch: text('applies_to_arch').array(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const userPermissionOverrides = pgTable('user_permission_overrides', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  permissionKey: text('permission_key').notNull(),
  effect: text('effect').notNull(),
  grantedBy: uuid('granted_by'),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const userRoleAssignments = pgTable('user_role_assignments', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  roleKey: text('role_key').notNull(),
  outletId: uuid('outlet_id'),
  assignedBy: uuid('assigned_by'),
  assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().default(sql`now()`),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

export const userLoginRestrictions = pgTable('user_login_restrictions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  dayOfWeek: smallint('day_of_week').notNull(),
  allowedFromPkt: text('allowed_from_pkt').notNull(),
  allowedToPkt: text('allowed_to_pkt').notNull(),
  crossesMidnight: boolean('crosses_midnight').notNull().default(false),
  effectiveFrom: date('effective_from'),
  effectiveTo: date('effective_to'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});

export const userShiftSessions = pgTable('user_shift_sessions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  deviceId: uuid('device_id').notNull(),
  registerId: uuid('register_id'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().default(sql`now()`),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  overrideUntil: timestamp('override_until', { withTimezone: true }),
  overrideReason: text('override_reason'),
  overrideApprovedBy: uuid('override_approved_by'),
  hlcTimestamp: text('hlc_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('pending'),
  syncedAt: timestamp('synced_at', { withTimezone: true }),
});

export const pinOverrideLogs = pgTable('pin_override_logs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  requestedByUserId: uuid('requested_by_user_id').notNull(),
  approvedByUserId: uuid('approved_by_user_id').notNull(),
  permissionKey: text('permission_key').notNull(),
  resourceType: text('resource_type'),
  resourceId: text('resource_id'),
  reason: text('reason'),
  overrideTokenJti: uuid('override_token_jti').notNull().unique(),
  /** Phase 2 elevation JWT jti (nullable; single-use with used_at). */
  elevationTokenJti: uuid('elevation_token_jti'),
  grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().default(sql`now()`),
  usedAt: timestamp('used_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const legalAcceptances = pgTable('legal_acceptances', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid('user_id').notNull(),
  documentKey: text('document_key').notNull(),
  version: text('version').notNull(),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull().default(sql`now()`),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
});

export const blockedUsersLog = pgTable('blocked_users_log', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  userId: uuid('user_id').notNull(),
  action: text('action').notNull(), // 'block' | 'unblock'
  reason: text('reason'),
  performedBy: uuid('performed_by').notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().default(sql`now()`),
  ipAddress: text('ip_address'),
  syncBroadcasted: boolean('sync_broadcasted').notNull().default(false),
});

export const staffAttendance = pgTable('staff_attendance', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  tenantId: uuid('tenant_id').notNull(),
  outletId: uuid('outlet_id').notNull(),
  userId: uuid('user_id').notNull(),
  checkInAt: timestamp('check_in_at', { withTimezone: true }).notNull().default(sql`now()`),
  checkOutAt: timestamp('check_out_at', { withTimezone: true }),
  checkInDeviceId: uuid('check_in_device_id'),
  checkOutDeviceId: uuid('check_out_device_id'),
  shiftSessionId: uuid('shift_session_id'),
  hoursWorked: numeric('hours_worked', { precision: 6, scale: 2 }),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
});


