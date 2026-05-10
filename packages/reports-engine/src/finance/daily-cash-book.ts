/**
 * D2. finance.daily_cash_book — Daily Cash Book Report
 * Includes opening/closing balances and all cash book entries.
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  opening_balance_pkr: number;
  cash_in_pkr: number;
  cash_out_pkr: number;
  closing_balance_pkr: number;
  entries_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'opening_balance_pkr', label_en: 'Opening', type: 'currency' },
  { key: 'cash_in_pkr', label_en: 'Cash In', type: 'currency', summable: true },
  { key: 'cash_out_pkr', label_en: 'Cash Out', type: 'currency', summable: true },
  { key: 'closing_balance_pkr', label_en: 'Closing', type: 'currency' },
  { key: 'entries_count', label_en: 'Manual Entries', type: 'number', summable: true },
];

export const financeDailyCashBook: Report<FinanceFilters, Row> = {
  key: 'finance.daily_cash_book',
  title: { en: 'Daily Cash Book', ur: 'روزانہ کیش بک' },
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
        o.name AS outlet_name,
        dcb.opening_balance_pkr::numeric,
        dcb.cash_in_pkr::numeric,
        dcb.cash_out_pkr::numeric,
        dcb.closing_balance_pkr::numeric,
        (SELECT count(*) FROM cash_book_entries cbe WHERE cbe.business_day_id = bd.id)::int AS entries_count
      FROM business_days bd
      JOIN daily_cash_books dcb ON dcb.business_day_id = bd.id
      JOIN outlets o ON o.id = bd.outlet_id
      WHERE bd.tenant_id = $1 
        AND bd.outlet_id = ANY($2) 
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY bd.business_date DESC, o.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      opening_balance_pkr: Number(r.opening_balance_pkr),
      cash_in_pkr: Number(r.cash_in_pkr),
      cash_out_pkr: Number(r.cash_out_pkr),
      closing_balance_pkr: Number(r.closing_balance_pkr),
      entries_count: Number(r.entries_count),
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
