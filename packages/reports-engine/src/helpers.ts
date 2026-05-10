/**
 * packages/reports-engine/src/helpers.ts
 *
 * Shared helpers for all report builders:
 *   - Offline gap detection (plan 14.3)
 *   - Outlet scope enforcement
 *   - Read-replica safety
 *   - Currency formatting (PKR Pakistani grouping 1,00,000)
 */
import type { Pool } from 'pg';
import type { OfflineGapDay, TenantContext } from './types.ts';

/**
 * Returns the intersection of user's outlet scope and requested outlet_ids.
 * If no outlet_ids provided in filters, returns full scope.
 */
export function resolveOutlets(ctx: TenantContext, requestedOutletIds?: string[]): string[] {
  if (!requestedOutletIds || requestedOutletIds.length === 0) {
    return ctx.outlet_scope;
  }
  return requestedOutletIds.filter(id => ctx.outlet_scope.includes(id));
}

/**
 * Part 14.3 — Offline-aware computation.
 *
 * Queries branch_online_status history to find any outlets that were
 * offline for a full business day within the date range.
 * Returns an array of { outlet_id, outlet_name, date } entries.
 */
export async function detectOfflineGaps(
  pool: Pool,
  tenantId: string,
  outletIds: string[],
  from: string,
  to: string
): Promise<OfflineGapDay[]> {
  if (outletIds.length === 0) return [];

  const { rows } = await pool.query<{
    outlet_id: string;
    outlet_name: string;
    gap_date: string;
  }>(`
    WITH date_range AS (
      SELECT generate_series($3::date, $4::date, '1 day') AS dt
    ),
    expected AS (
      SELECT o.id AS outlet_id, o.name AS outlet_name, dr.dt::date AS gap_date
      FROM outlets o
      CROSS JOIN date_range dr
      WHERE o.id = ANY($2) AND o.tenant_id = $1
    ),
    actual AS (
      SELECT DISTINCT bd.outlet_id, bd.business_date
      FROM business_days bd
      WHERE bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
    )
    SELECT e.outlet_id, e.outlet_name, e.gap_date::text
    FROM expected e
    LEFT JOIN actual a ON a.outlet_id = e.outlet_id AND a.business_date = e.gap_date
    WHERE a.outlet_id IS NULL
    ORDER BY e.gap_date, e.outlet_name
  `, [tenantId, outletIds, from, to]);

  return rows.map(r => ({
    outlet_id: r.outlet_id,
    outlet_name: r.outlet_name,
    date: r.gap_date,
  }));
}

/**
 * Sets transaction to read-only (defensive, per plan 14.0).
 */
export async function setReadOnly(pool: Pool): Promise<void> {
  await pool.query('SET LOCAL transaction_read_only = on');
}

/**
 * Format PKR with Pakistani grouping: 1,00,000.00
 */
export function formatPkr(amount: number): string {
  return new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Compute totals row by summing all summable columns.
 */
export function computeTotals<T extends Record<string, unknown>>(
  rows: T[],
  summableKeys: (keyof T & string)[]
): Partial<T> & { _aggregates: Record<string, number> } {
  const totals: Record<string, number> = {};
  const aggregates: Record<string, number> = {};

  for (const key of summableKeys) {
    let sum = 0;
    for (const row of rows) {
      const val = row[key];
      if (typeof val === 'number') sum += val;
    }
    totals[key] = sum;
    aggregates[key] = sum;
  }

  return { ...totals, _aggregates: aggregates } as Partial<T> & { _aggregates: Record<string, number> };
}

/** Current time in tenant timezone as ISO string */
export function nowInTz(tz: string): string {
  return new Date().toLocaleString('en-US', { timeZone: tz }) + ' PKT';
}
