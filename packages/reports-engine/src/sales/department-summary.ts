/**
 * A4. sales.department_summary — Department Summary
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  department_name: string;
  qty: number;
  net_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'department_name', label_en: 'Department', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty Sold', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesDepartmentSummary: Report<SalesFilters, Row> = {
  key: 'sales.department_summary',
  title: { en: 'Department Summary', ur: 'محکمہ کا خلاصہ' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: SalesFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        coalesce(md.name, 'Unassigned') AS department_name,
        coalesce(sum(oi.qty), 0)::int AS qty,
        coalesce(sum(oi.line_total_pkr), 0)::numeric AS net_pkr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN business_days bd ON bd.id = o.business_day_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      LEFT JOIN menu_departments md ON md.id = mc.department_id
      WHERE o.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled', 'voided', 'refunded')
        ${orderTypeFilter}
      GROUP BY md.id, md.name
      ORDER BY net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty: Number(r.qty),
      net_pkr: Number(r.net_pkr),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(numericRows, summable);

    return {
      rows: numericRows,
      totals,
      offlineGapDays: gaps,
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};
