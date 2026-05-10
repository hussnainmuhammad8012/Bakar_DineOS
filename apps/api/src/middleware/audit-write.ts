/**
 * Transactional audit helper (TRANSFORMATION_PLAN Phase 1).
 * Always pass the Drizzle `db` from inside `withTenant()` so the INSERT shares
 * the business transaction and rolls back with it.
 */
import { writeAuditLog, type AuditEntry, type DrizzleDb } from "@pos/auth";

export type { AuditEntry, DrizzleDb };

export async function auditWrite(
  db: DrizzleDb,
  entry: AuditEntry,
): Promise<void> {
  return writeAuditLog(db, entry);
}
