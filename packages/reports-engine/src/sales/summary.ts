/**
 * A1. sales.summary — Sales Summary Report
 * Sources: orders, order_items, payments, business_days
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  orders_count: number;
  gross_pkr: number;
  discount_pkr: number;
  net_pkr: number;
  gst_pkr: number;
  service_charge_pkr: number;
  total_pkr: number;
  voids_pkr: number;
  refunds_pkr: number;
  aov_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'gross_pkr', label_en: 'Gross Sales', type: 'currency', summable: true },
  { key: 'discount_pkr', label_en: 'Discounts', type: 'currency', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
  { key: 'gst_pkr', label_en: 'GST', type: 'currency', summable: true },
  { key: 'service_charge_pkr', label_en: 'Service Charge', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', summable: true },
  { key: 'voids_pkr', label_en: 'Voids', type: 'currency', summable: true },
  { key: 'refunds_pkr', label_en: 'Refunds', type: 'currency', summable: true },
  { key: 'aov_pkr', label_en: 'AOV', type: 'currency' },
];

export const salesSummary: Report<SalesFilters, Row> = {
  key: 'sales.summary',
  title: { en: 'Sales Summary', ur: 'فروخت کا خلاصہ' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: SalesFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length
      ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        bd.business_date::text AS business_date,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        coalesce(sum(o.subtotal_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS gross_pkr,
        coalesce(sum(o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS discount_pkr,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr,
        coalesce(sum(o.gst_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS gst_pkr,
        coalesce(sum(o.service_charge_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS service_charge_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS total_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status = 'voided'), 0)::numeric AS voids_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status = 'refunded'), 0)::numeric AS refunds_pkr,
        CASE WHEN count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided')) > 0
          THEN round(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided'))
               / count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 2)
          ELSE 0 END::numeric AS aov_pkr
      FROM business_days bd
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.tenant_id = $1 ${orderTypeFilter}
      WHERE bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      GROUP BY bd.business_date
      ORDER BY bd.business_date
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      orders_count: Number(r.orders_count),
      gross_pkr: Number(r.gross_pkr),
      discount_pkr: Number(r.discount_pkr),
      net_pkr: Number(r.net_pkr),
      gst_pkr: Number(r.gst_pkr),
      service_charge_pkr: Number(r.service_charge_pkr),
      total_pkr: Number(r.total_pkr),
      voids_pkr: Number(r.voids_pkr),
      refunds_pkr: Number(r.refunds_pkr),
      aov_pkr: Number(r.aov_pkr),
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
