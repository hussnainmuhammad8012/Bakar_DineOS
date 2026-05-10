/**
 * OP6. operations.manager-override — Manager Override Report
 * Sources: pin_overrides, users, pos_registers
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  override_id: string;
  manager_name: string;
  permission_code: string;
  outlet_name: string;
  register_name: string;
  reason: string;
  duration_seconds: number;
  created_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'created_at', label_en: 'Time', type: 'date', sortable: true },
  { key: 'manager_name', label_en: 'Manager', type: 'string', sortable: true },
  { key: 'permission_code', label_en: 'Permission', type: 'string' },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
  { key: 'register_name', label_en: 'Register', type: 'string' },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'duration_seconds', label_en: 'Duration (sec)', type: 'number', summable: true },
];

export const operationsManagerOverride: Report<BaseFilters, Row> = {
  key: 'operations.manager-override',
  title: { en: 'Manager Overrides', ur: 'منیجر اووررائڈ' },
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
        po.id AS override_id,
        COALESCE(u.display_name, u.full_name, 'System') AS manager_name,
        po.permission_code,
        ou.name AS outlet_name,
        COALESCE(pr.name, 'Unknown') AS register_name,
        po.reason,
        COALESCE(po.duration_seconds, 0)::int AS duration_seconds,
        po.created_at::text
      FROM pin_overrides po
      LEFT JOIN users u ON u.id = po.manager_user_id
      LEFT JOIN outlets ou ON ou.id = po.outlet_id
      LEFT JOIN pos_registers pr ON pr.id = po.register_id
      WHERE po.tenant_id = $1
        AND po.outlet_id = ANY($2)
        AND po.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY po.created_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      duration_seconds: Number(r.duration_seconds),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
