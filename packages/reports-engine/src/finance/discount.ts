/**
 * D3. finance.discount — Discount Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  discount_type: string;
  outlet_name: string;
  total_discount_pkr: number;
  orders_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'discount_type', label_en: 'Discount Type', type: 'string', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'total_discount_pkr', label_en: 'Total Discount', type: 'currency', summable: true },
  { key: 'orders_count', label_en: 'Orders Applied', type: 'number', summable: true },
];

export const financeDiscount: Report<FinanceFilters, Row> = {
  key: 'finance.discount',
  title: { en: 'Discount Report', ur: 'ڈسکاؤنٹ رپورٹ' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: financeFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: FinanceFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        od.discount_type,
        out.name AS outlet_name,
        coalesce(sum(od.discount_pkr), 0)::numeric AS total_discount_pkr,
        count(od.id)::int AS orders_count
      FROM order_discounts od
      JOIN orders o ON o.id = od.order_id
      JOIN outlets out ON out.id = o.outlet_id
      JOIN business_days bd ON bd.id = o.business_day_id
      WHERE od.tenant_id = $1 
        AND o.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      GROUP BY od.discount_type, out.id, out.name
      ORDER BY total_discount_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_discount_pkr: Number(r.total_discount_pkr),
      orders_count: Number(r.orders_count),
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

