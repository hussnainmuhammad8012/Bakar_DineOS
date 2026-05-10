/**
 * A10. sales.date_wise_summary — Date-Wise Summary Report
 * Daily roll-ups including offline-day flag column.
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  orders_count: number;
  net_pkr: number;
  gst_pkr: number;
  total_pkr: number;
  is_offline_period: boolean;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
  { key: 'gst_pkr', label_en: 'Tax', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', summable: true },
  { key: 'is_offline_period', label_en: 'Offline Sync Warning', type: 'boolean' },
];

export const salesDateWiseSummary: Report<SalesFilters, Row> = {
  key: 'sales.date_wise_summary',
  title: { en: 'Date-Wise Summary', ur: 'تاریخ وار خلاصہ' },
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
        bd.business_date::text AS business_date,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr,
        coalesce(sum(o.gst_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS gst_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS total_pkr
      FROM business_days bd
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.tenant_id = $1 ${orderTypeFilter}
      WHERE bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      GROUP BY bd.business_date
      ORDER BY bd.business_date
    `, params);

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);

    const numericRows = rows.map(r => ({
      ...r,
      orders_count: Number(r.orders_count),
      net_pkr: Number(r.net_pkr),
      gst_pkr: Number(r.gst_pkr),
      total_pkr: Number(r.total_pkr),
      // Flag true if there's any gap entry for this specific business date
      is_offline_period: gaps.some(g => g.date === r.business_date),
    }));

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
