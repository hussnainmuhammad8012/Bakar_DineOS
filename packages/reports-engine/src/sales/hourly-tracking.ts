/**
 * A7. sales.hourly_tracking — Hourly Tracking Report
 * Granular breakdown of sales performance per hour across outlets.
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  hour_of_day: number;
  outlet_name: string;
  orders_count: number;
  qty: number;
  net_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'hour_of_day', label_en: 'Hour (24h)', type: 'number', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'qty', label_en: 'Items Sold', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesHourlyTracking: Report<SalesFilters, Row> = {
  key: 'sales.hourly_tracking',
  title: { en: 'Hourly Tracking', ur: 'گھنٹہ وار ٹریکنگ' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: SalesFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: any[] = [ctx.tenant_id, outlets, filters.from, filters.to, ctx.timezone];
    let orderTypeFilter = '';
    if (filters.order_types?.length) {
      orderTypeFilter = `AND o.order_type = ANY($6)`;
      params.push(filters.order_types);
    }

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        EXTRACT(HOUR FROM o.created_at AT TIME ZONE $5::text)::int AS hour_of_day,
        out.name AS outlet_name,
        count(DISTINCT o.id)::int AS orders_count,
        coalesce(sum(oi.qty), 0)::int AS qty,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr), 0)::numeric AS net_pkr
      FROM business_days bd
      JOIN outlets out ON out.id = bd.outlet_id
      JOIN orders o ON o.business_day_id = bd.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.tenant_id = $1 
        AND bd.outlet_id = ANY($2) 
        AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled', 'voided')
        ${orderTypeFilter}
      GROUP BY hour_of_day, out.name
      ORDER BY hour_of_day, out.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      orders_count: Number(r.orders_count),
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

