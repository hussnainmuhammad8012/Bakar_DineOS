/**
 * B11. orders.customer_wise_summary — Customer-Wise Summary Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  customer_name: string;
  customer_phone: string;
  total_orders: number;
  total_spent: number;
  loyalty_points: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'customer_name', label_en: 'Customer Name', type: 'string', sortable: true },
  { key: 'customer_phone', label_en: 'Phone', type: 'string', sortable: true },
  { key: 'total_orders', label_en: 'Orders', type: 'number', summable: true },
  { key: 'total_spent', label_en: 'Total Spent', type: 'currency', summable: true },
  { key: 'loyalty_points', label_en: 'Points', type: 'number', summable: true },
];

export const ordersCustomerWiseSummary: Report<BaseFilters, Row> = {
  key: 'orders.customer_wise_summary',
  title: { en: 'Customer-Wise Summary', ur: 'گاہک کے لحاظ سے خلاصہ' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        c.name AS customer_name,
        c.phone AS customer_phone,
        count(o.id)::int AS total_orders,
        coalesce(sum(o.total_pkr), 0)::numeric AS total_spent,
        coalesce(max(c.loyalty_points), 0)::numeric AS loyalty_points
      FROM customers c
      JOIN orders o ON o.customer_id = c.id
      JOIN business_days bd ON bd.id = o.business_day_id
      WHERE c.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      GROUP BY c.id, c.name, c.phone
      ORDER BY total_spent DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_orders: Number(r.total_orders),
      total_spent: Number(r.total_spent),
      loyalty_points: Number(r.loyalty_points),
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

