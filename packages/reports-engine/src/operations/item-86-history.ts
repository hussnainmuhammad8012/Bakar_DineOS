/**
 * OP4. operations.item-86-history — Item 86 Event History
 * Sources: item_86_events, menu_items, users, outlets
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  event_id: string;
  menu_item: string;
  outlet_name: string;
  triggered_by: string;
  triggered_at: string;
  reversed_by: string;
  reversed_at: string;
  duration_hours: number;
  reason: string;
  status: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'triggered_at', label_en: 'Triggered', type: 'date', sortable: true },
  { key: 'menu_item', label_en: 'Item', type: 'string' },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
  { key: 'triggered_by', label_en: 'Triggered By', type: 'string' },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'reversed_by', label_en: 'Reversed By', type: 'string' },
  { key: 'reversed_at', label_en: 'Reversed', type: 'date' },
  { key: 'duration_hours', label_en: 'Duration (hrs)', type: 'number' },
  { key: 'status', label_en: 'Status', type: 'string' },
];

export const operationsItem86History: Report<BaseFilters, Row> = {
  key: 'operations.item-86-history',
  title: { en: 'Item 86 History', ur: 'آئٹم 86 کی تاریخ' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        e.id AS event_id,
        mi.name AS menu_item,
        ou.name AS outlet_name,
        COALESCE(u1.display_name, u1.full_name, 'System') AS triggered_by,
        e.triggered_at::text,
        COALESCE(u2.display_name, u2.full_name, '—') AS reversed_by,
        e.reversed_at::text,
        ROUND(EXTRACT(EPOCH FROM (COALESCE(e.reversed_at, now()) - e.triggered_at)) / 3600, 2)::numeric AS duration_hours,
        e.reason,
        CASE WHEN e.reversed_at IS NULL THEN 'active' ELSE 'resolved' END AS status
      FROM item_86_events e
      JOIN menu_items mi ON mi.id = e.menu_item_id
      LEFT JOIN outlets ou ON ou.id = e.outlet_id
      LEFT JOIN users u1 ON u1.id = e.triggered_by
      LEFT JOIN users u2 ON u2.id = e.reversed_by
      WHERE e.tenant_id = $1
        AND e.outlet_id = ANY($2)
        AND e.triggered_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY e.triggered_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      duration_hours: Number(r.duration_hours),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
