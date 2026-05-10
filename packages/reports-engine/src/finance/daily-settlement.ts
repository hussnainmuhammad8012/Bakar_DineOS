/**
 * D6. finance.daily_settlement — Daily Settlement Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  gross_sales: number;
  discounts: number;
  tax: number;
  net_settlement: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'gross_sales', label_en: 'Gross Sales', type: 'currency', summable: true },
  { key: 'discounts', label_en: 'Discounts', type: 'currency', summable: true },
  { key: 'tax', label_en: 'Tax', type: 'currency', summable: true },
  { key: 'net_settlement', label_en: 'Net Settlement', type: 'currency', summable: true },
];

export const financeDailySettlement: Report<FinanceFilters, Row> = {
  key: 'finance.daily_settlement',
  title: { en: 'Daily Settlement Report', ur: 'روزانہ کی تصفیہ' },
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
        bd.business_date::text AS business_date,
        out.name AS outlet_name,
        coalesce(sum(o.subtotal_pkr), 0)::numeric AS gross_sales,
        coalesce(sum(o.discount_pkr), 0)::numeric AS discounts,
        coalesce(sum(o.gst_pkr), 0)::numeric AS tax,
        coalesce(sum(o.total_pkr), 0)::numeric AS net_settlement
      FROM business_days bd
      JOIN outlets out ON out.id = bd.outlet_id
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.status NOT IN ('cancelled', 'voided', 'refunded')
      WHERE bd.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      GROUP BY bd.id, bd.business_date, out.name
      ORDER BY bd.business_date DESC, out.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      gross_sales: Number(r.gross_sales),
      discounts: Number(r.discounts),
      tax: Number(r.tax),
      net_settlement: Number(r.net_settlement),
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

