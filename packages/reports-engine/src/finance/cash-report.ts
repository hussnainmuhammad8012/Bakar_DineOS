/**
 * D1. finance.cash_report — Cash Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  cash_sales_pkr: number;
  cash_in_manual_pkr: number;
  cash_out_manual_pkr: number;
  bank_deposits_pkr: number;
  net_cash_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'cash_sales_pkr', label_en: 'Cash Sales', type: 'currency', summable: true },
  { key: 'cash_in_manual_pkr', label_en: 'Cash In (M)', type: 'currency', summable: true },
  { key: 'cash_out_manual_pkr', label_en: 'Cash Out (M)', type: 'currency', summable: true },
  { key: 'bank_deposits_pkr', label_en: 'Bank Deposits', type: 'currency', summable: true },
  { key: 'net_cash_pkr', label_en: 'Net Cash', type: 'currency', summable: true },
];

export const financeCashReport: Report<FinanceFilters, Row> = {
  key: 'finance.cash_report',
  title: { en: 'Cash Report', ur: 'کیش رپورٹ' },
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
        coalesce((SELECT sum(total_pkr) FROM orders WHERE business_day_id = bd.id AND status = 'paid'), 0)::numeric AS cash_sales_pkr,
        coalesce((SELECT sum(amount_pkr) FROM cash_book_entries WHERE business_day_id = bd.id AND direction = 'in'), 0)::numeric AS cash_in_manual_pkr,
        coalesce((SELECT sum(amount_pkr) FROM cash_book_entries WHERE business_day_id = bd.id AND direction = 'out'), 0)::numeric AS cash_out_manual_pkr,
        coalesce((SELECT sum(amount_pkr) FROM bank_deposits WHERE business_day_id = bd.id), 0)::numeric AS bank_deposits_pkr,
        0 AS net_cash_pkr
      FROM business_days bd
      JOIN outlets out ON out.id = bd.outlet_id
      WHERE bd.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY bd.business_date DESC, out.name
    `, params);

    const numericRows = rows.map(r => {
      const sales = Number(r.cash_sales_pkr);
      const inM = Number(r.cash_in_manual_pkr);
      const outM = Number(r.cash_out_manual_pkr);
      const deposits = Number(r.bank_deposits_pkr);
      return {
        ...r,
        cash_sales_pkr: sales,
        cash_in_manual_pkr: inM,
        cash_out_manual_pkr: outM,
        bank_deposits_pkr: deposits,
        net_cash_pkr: sales + inM - outM - deposits,
      };
    });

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

