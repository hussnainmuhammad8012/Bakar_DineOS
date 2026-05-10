/**
 * Phase 2 — routes high-priority auditor flags from audit-like signals.
 * Creates in-app notifications targeting the `auditor` role so compliance
 * staff see critical events immediately.
 */
import { getPool } from "@pos/db/client";
import { randomUUID } from "crypto";

export const AUDITOR_PRIORITY_AUDIT_ACTIONS = [
  "self_approval_blocked",
  "negative_stock_event",
  "cross_tender_refund",
  "transfer_discrepancy_disputed",
  "aggregator_ingestion_exception",
  "item_86_frequency_exceeded",
] as const;

export type AuditorPriorityAuditAction =
  (typeof AUDITOR_PRIORITY_AUDIT_ACTIONS)[number];

export interface AuditorFlagSignal {
  tenantId: string;
  action: string;
  module?: string | undefined;
  resourceId?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
}

const ACTION_TITLES: Record<string, { en: string; ur: string }> = {
  self_approval_blocked: {
    en: "Self-approval blocked",
    ur: "خود منظوری روکی گئی",
  },
  negative_stock_event: {
    en: "Negative stock event",
    ur: "منفی اسٹاک واقعہ",
  },
  cross_tender_refund: {
    en: "Cross-tender refund executed",
    ur: "کراس ٹینڈر ریفنڈ عمل میں لایا گیا",
  },
  transfer_discrepancy_disputed: {
    en: "Transfer discrepancy disputed",
    ur: "منتقلی تضادات متنازعہ",
  },
  aggregator_ingestion_exception: {
    en: "Aggregator ingestion exception",
    ur: "ایگریگیٹر انجیشن مسئلہ",
  },
  item_86_frequency_exceeded: {
    en: "Item 86 frequency exceeded",
    ur: "آئٹم 86 کی تعدد سے تجاوز",
  },
};

/**
 * Creates a critical in-app notification for the auditor role.
 * Callers may fire-and-forget (do not await) — errors are caught internally.
 */
export async function routeAuditorPriorityFlags(
  signal: AuditorFlagSignal,
): Promise<void> {
  if (!AUDITOR_PRIORITY_AUDIT_ACTIONS.includes(signal.action as any)) {
    return; // Only priority actions generate auditor flags
  }

  const titles = ACTION_TITLES[signal.action] ?? {
    en: `Audit flag: ${signal.action}`,
    ur: `آڈٹ فلاگ: ${signal.action}`,
  };

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query(
      `INSERT INTO notifications (
         id, tenant_id, recipient_role_key, event_key, severity,
         title_en, title_ur, body_en, body_ur,
         resource_type, resource_id, data, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())`,
      [
        randomUUID(),
        signal.tenantId,
        "auditor",
        signal.action,
        "critical",
        titles.en,
        titles.ur,
        `${titles.en} in module ${signal.module ?? "unknown"}`,
        `${titles.ur} — ${signal.module ?? "unknown"}`,
        signal.module ?? "audit",
        signal.resourceId ?? null,
        JSON.stringify(signal.metadata ?? {}),
      ],
    );
  } catch (err) {
    // Never let notification insertion fail the business transaction
    console.error("[auditor-flag-router] Failed to insert flag:", err);
  } finally {
    client.release();
  }
}
