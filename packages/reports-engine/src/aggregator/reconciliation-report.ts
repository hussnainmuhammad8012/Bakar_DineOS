/**
 * AG1. aggregator.reconciliation-report — Aggregator Reconciliation
 * Sources: orders, aggregator_configs, outlets
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  platform: string;
  outlet_name: string;
  orders_count: number;
  gross_revenue_pkr: number;
  commission_pkr: number;
  net_revenue_pkr: number;
  cod_collected_pkr: number;
  settlement_cycle_days: number;
  tax_treatment: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'platform', label_en: 'Platform', type: 'string', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'gross_revenue_pkr', label_en: 'Gross', type: 'currency', summable: true },
  { key: 'commission_pkr', label_en: 'Commission', type: 'currency', summable: true },
  { key: 'net_revenue_pkr', label_en: 'Net', type: 'currency', summable: true },
  { key: 'cod_collected_pkr', label_en: 'COD', type: 'currency', summable: true },
  { key: 'settlement_cycle_days', label_en: 'Cycle (days)', type: 'number' },
  { key: 'tax_treatment', label_en: 'Tax', type: 'string' },
];

export const aggregatorReconciliationReport: Report<BaseFilters, Row> = {
  key: 'aggregator.reconciliation-report',
  title: { en: 'Aggregator Reconciliation', ur: 'ایگریگیٹر تصفیہ' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        o.aggregator_platform AS platform,
        ou.name AS outlet_name,
        COUNT(*)::int AS orders_count,
        COALESCE(SUM(o.subtotal_pkr), 0)::numeric AS gross_revenue_pkr,
        COALESCE(SUM(
          o.subtotal_pkr * COALESCE(ac.commission_pct, 0) / 100
        ), 0)::numeric AS commission_pkr,
        COALESCE(SUM(o.total_pkr), 0)::numeric AS net_revenue_pkr,
        COALESCE(SUM(CASE WHEN o.is_prepaid = false THEN o.cod_amount ELSE 0 END), 0)::numeric AS cod_collected_pkr,
        COALESCE(ac.settlement_cycle_days, 7)::numeric AS settlement_cycle_days,
        COALESCE(ac.tax_treatment, 'exclusive') AS tax_treatment
      FROM orders o
      LEFT JOIN aggregator_configs ac
        ON ac.tenant_id = o.tenant_id
        AND ac.outlet_id = o.outlet_id
        AND ac.platform = o.aggregator_platform
      LEFT JOIN outlets ou ON ou.id = o.outlet_id
      WHERE o.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND o.type = 'aggregator'
        AND o.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      GROUP BY o.aggregator_platform, ou.name, ac.settlement_cycle_days, ac.tax_treatment
      ORDER BY net_revenue_pkr DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      orders_count: Number(r.orders_count),
      gross_revenue_pkr: Number(r.gross_revenue_pkr),
      commission_pkr: Number(r.commission_pkr),
      net_revenue_pkr: Number(r.net_revenue_pkr),
      cod_collected_pkr: Number(r.cod_collected_pkr),
      settlement_cycle_days: Number(r.settlement_cycle_days),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
