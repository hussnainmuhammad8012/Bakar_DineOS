/**
 * B6. orders.register_summary — Register Summary Report
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  register_name: string;
  outlet_name: string;
  orders_count: number;
  net_pkr: number;
  total_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'register_name', label_en: 'Register', type: 'string', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total Sales', type: 'currency', summable: true },
];

export const ordersRegisterSummary: Report<OrderFilters, Row> = {
  key: 'orders.register_summary',
  title: { en: 'Register Summary', ur: 'رجسٹر کا خلاصہ' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: orderFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: OrderFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        reg.name AS register_name,
        out.name AS outlet_name,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS total_pkr
      FROM registers reg
      JOIN outlets out ON out.id = reg.outlet_id
      LEFT JOIN orders o ON o.register_id = reg.id
      LEFT JOIN business_days bd ON bd.id = o.business_day_id
      WHERE reg.tenant_id = $1 
        AND reg.outlet_id = ANY($2)
        AND (bd.business_date IS NULL OR bd.business_date BETWEEN $3 AND $4)
      GROUP BY reg.id, reg.name, out.name
      ORDER BY out.name, reg.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      orders_count: Number(r.orders_count),
      net_pkr: Number(r.net_pkr),
      total_pkr: Number(r.total_pkr),
    })).filter(r => r.orders_count > 0);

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

