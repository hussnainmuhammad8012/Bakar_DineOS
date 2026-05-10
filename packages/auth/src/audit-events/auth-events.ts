/**
 * Typed builders for authentication audit events (TRANSFORMATION_PLAN Phase 1).
 * Use with writeAuditLog / auditWrite inside an active withTenant transaction.
 */
import type { AuditEntry } from "../audit.ts";

export function authLoginAuditEntry(input: {
  tenantId: string;
  userId: string;
  ip?: string | undefined;
  userAgent?: string | undefined;
  requestId?: string | undefined;
}): AuditEntry {
  const entry: AuditEntry = {
    tenant_id: input.tenantId,
    actor_type: "user",
    actor_id: input.userId,
    module: "auth",
    action: "auth:login",
    resource_type: "user",
    resource_id: input.userId,
    metadata: { event: "user:login" },
  };
  if (input.ip !== undefined) entry.ip_address = input.ip;
  if (input.userAgent !== undefined) entry.user_agent = input.userAgent;
  if (input.requestId !== undefined) entry.request_id = input.requestId;
  return entry;
}

export function authLogoutAuditEntry(input: {
  tenantId: string;
  userId: string;
  ip?: string | undefined;
  userAgent?: string | undefined;
  requestId?: string | undefined;
}): AuditEntry {
  const entry: AuditEntry = {
    tenant_id: input.tenantId,
    actor_type: "user",
    actor_id: input.userId,
    module: "auth",
    action: "auth:logout",
    resource_type: "user",
    resource_id: input.userId,
    metadata: { event: "user:logout" },
  };
  if (input.ip !== undefined) entry.ip_address = input.ip;
  if (input.userAgent !== undefined) entry.user_agent = input.userAgent;
  if (input.requestId !== undefined) entry.request_id = input.requestId;
  return entry;
}

export function auditSettingsModifiedEntry(input: {
  tenantId: string;
  actorUserId: string;
  resourceId?: string | undefined;
  before?: Record<string, unknown> | undefined;
  after?: Record<string, unknown> | undefined;
  ip?: string | undefined;
  userAgent?: string | undefined;
  requestId?: string | undefined;
}): AuditEntry {
  const entry: AuditEntry = {
    tenant_id: input.tenantId,
    actor_type: "user",
    actor_id: input.actorUserId,
    module: "audit",
    action: "audit:settings_modified",
    resource_type: "audit_settings",
    resource_id: input.resourceId ?? input.tenantId,
  };
  if (input.before !== undefined) entry.before_state = input.before;
  if (input.after !== undefined) entry.after_state = input.after;
  if (input.ip !== undefined) entry.ip_address = input.ip;
  if (input.userAgent !== undefined) entry.user_agent = input.userAgent;
  if (input.requestId !== undefined) entry.request_id = input.requestId;
  return entry;
}
