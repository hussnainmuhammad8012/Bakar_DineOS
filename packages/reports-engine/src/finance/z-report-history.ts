/**
 * F11. finance.z-report-history — Z-Report History with Sign-off
 * Sources: business_days, orders, cash_drawer_sessions
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  opening_cash_pkr: number;
  sales_cash_pkr: number;
  sales_card_pkr: number;
  total_sales_pkr: number;
  expenses_pkr: number;
  deposits_pkr: number;
  declared_cash_pkr: number;
  expected_cash_pkr: number;
  variance_pkr: number;
  signed_off_by: string;
  signed_off_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
  { key: 'opening_cash_pkr', label_en: 'Opening', type: 'currency', summable: true },
  { key: 'sales_cash_pkr', label_en: 'Cash Sales', type: 'currency', summable: true },
  { key: 'sales_card_pkr', label_en: 'Card Sales', type: 'currency', summable: true },
  { key: 'total_sales_pkr', label_en: 'Total Sales', type: 'currency', summable: true },
  { key: 'expenses_pkr', label_en: 'Expenses', type: 'currency', summable: true },
  { key: 'deposits_pkr', label_en: 'Deposits', type: 'currency', summable: true },
  { key: 'declared_cash_pkr', label_en: 'Declared', type: 'currency', summable: true },
  { key: 'expected_cash_pkr', label_en: 'Expected', type: 'currency', summable: true },
  { key: 'variance_pkr', label_en: 'Variance', type: 'currency', summable: true },
  { key: 'signed_off_by', label_en: 'Signed By', type: 'string' },
  { key: 'signed_off_at', label_en: 'Sign-off', type: 'date' },
];

export const financeZReportHistory: Report<BaseFilters, Row> = {
  key: 'finance.z-report-history',
  title: { en: 'Z-Report History', ur: 'زیڈ رپورٹ کی تاریخ' },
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
        bd.business_date::text AS business_date,
        ou.name AS outlet_name,
        COALESCE(bd.opening_cash_pkr, 0)::numeric AS opening_cash_pkr,
        COALESCE(bd.sales_cash_pkr, 0)::numeric AS sales_cash_pkr,
        COALESCE(bd.sales_card_pkr, 0)::numeric AS sales_card_pkr,
        COALESCE(bd.total_sales_pkr, 0)::numeric AS total_sales_pkr,
        COALESCE(bd.expenses_pkr, 0)::numeric AS expenses_pkr,
        COALESCE(bd.deposits_pkr, 0)::numeric AS deposits_pkr,
        COALESCE(bd.declared_cash_pkr, 0)::numeric AS declared_cash_pkr,
        COALESCE(bd.expected_cash_pkr, 0)::numeric AS expected_cash_pkr,
        COALESCE(bd.variance_pkr, 0)::numeric AS variance_pkr,
        COALESCE(u.display_name, u.full_name, '—') AS signed_off_by,
        bd.closed_at::text AS signed_off_at
      FROM business_days bd
      LEFT JOIN outlets ou ON ou.id = bd.outlet_id
      LEFT JOIN users u ON u.id = bd.closed_by
      WHERE bd.tenant_id = $1
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY bd.business_date DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      opening_cash_pkr: Number(r.opening_cash_pkr),
      sales_cash_pkr: Number(r.sales_cash_pkr),
      sales_card_pkr: Number(r.sales_card_pkr),
      total_sales_pkr: Number(r.total_sales_pkr),
      expenses_pkr: Number(r.expenses_pkr),
      deposits_pkr: Number(r.deposits_pkr),
      declared_cash_pkr: Number(r.declared_cash_pkr),
      expected_cash_pkr: Number(r.expected_cash_pkr),
      variance_pkr: Number(r.variance_pkr),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
