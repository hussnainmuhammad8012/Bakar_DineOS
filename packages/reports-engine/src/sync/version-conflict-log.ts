/**
 * S1. sync.version-conflict-log — Version Conflict Log
 * Sources: conflict_logs, sync_sessions, users
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  conflict_id: string;
  table_name: string;
  record_id: string;
  conflict_type: string;
  device_id: string;
  detected_at: string;
  resolved_by: string;
  resolved_at: string;
  resolution_action: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'detected_at', label_en: 'Detected', type: 'date', sortable: true },
  { key: 'table_name', label_en: 'Table', type: 'string', sortable: true },
  { key: 'record_id', label_en: 'Record', type: 'string' },
  { key: 'conflict_type', label_en: 'Type', type: 'string' },
  { key: 'device_id', label_en: 'Device', type: 'string' },
  { key: 'resolved_by', label_en: 'Resolved By', type: 'string' },
  { key: 'resolved_at', label_en: 'Resolved', type: 'date' },
  { key: 'resolution_action', label_en: 'Action', type: 'string' },
];

export const syncVersionConflictLog: Report<BaseFilters, Row> = {
  key: 'sync.version-conflict-log',
  title: { en: 'Version Conflict Log', ur: 'ورژن تنازعہ لاگ' },
  category: 'compliance',
  defaultEnabled: true,
  permissions: ['reports:view:compliance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        cl.id AS conflict_id,
        cl.table_name,
        cl.record_id,
        cl.conflict_type,
        COALESCE(cl.device_id::text, 'unknown') AS device_id,
        cl.detected_at::text,
        COALESCE(u.display_name, u.full_name, '—') AS resolved_by,
        cl.resolved_at::text,
        COALESCE(cl.resolution_action, 'pending') AS resolution_action
      FROM conflict_logs cl
      LEFT JOIN sync_sessions ss ON ss.id = cl.session_id
      LEFT JOIN users u ON u.id = cl.resolved_by
      WHERE cl.tenant_id = $1
        AND COALESCE(ss.outlet_id, cl.outlet_id::uuid) = ANY($2)
        AND cl.detected_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY cl.detected_at DESC
    `, params);

    const rows = raw.map(r => ({ ...r }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
