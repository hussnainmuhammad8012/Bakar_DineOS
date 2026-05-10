/**
 * D11. finance.partner_profit — Partner Profit Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  period_start: string;
  period_end: string;
  total_revenue_pkr: number;
  total_expenses_pkr: number;
  net_profit_pkr: number;
  is_finalized: boolean;
}

const columns: ColumnDef<Row>[] = [
  { key: 'period_start', label_en: 'Start Date', type: 'date', sortable: true },
  { key: 'period_end', label_en: 'End Date', type: 'date', sortable: true },
  { key: 'total_revenue_pkr', label_en: 'Revenue', type: 'currency', summable: true },
  { key: 'total_expenses_pkr', label_en: 'Expenses', type: 'currency', summable: true },
  { key: 'net_profit_pkr', label_en: 'Net Profit', type: 'currency', summable: true },
  { key: 'is_finalized', label_en: 'Status', type: 'string' },
];

export const financePartnerProfit: Report<BaseFilters, Row> = {
  key: 'finance.partner_profit',
  title: { en: 'Partner Profit Report', ur: 'پارٹنر کا منافع' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        period_start::text,
        period_end::text,
        total_revenue_pkr::numeric,
        total_expenses_pkr::numeric,
        net_profit_pkr::numeric,
        is_finalized
      FROM partner_profit_reports
      WHERE tenant_id = $1 
        AND period_start >= $2 
        AND period_end <= $3
      ORDER BY period_start DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_revenue_pkr: Number(r.total_revenue_pkr),
      total_expenses_pkr: Number(r.total_expenses_pkr),
      net_profit_pkr: Number(r.net_profit_pkr),
      is_finalized: r.is_finalized ? 'Finalized' : 'Draft',
    })) as any;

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

