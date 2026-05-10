/**
 * D5. finance.bank_deposits — Bank Deposit Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  bank_name: string;
  account_number: string;
  amount_pkr: number;
  deposited_by: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'bank_name', label_en: 'Bank', type: 'string', sortable: true },
  { key: 'account_number', label_en: 'Account #', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'deposited_by', label_en: 'Deposited By', type: 'string' },
];

export const financeBankDeposits: Report<FinanceFilters, Row> = {
  key: 'finance.bank_deposits',
  title: { en: 'Bank Deposit Report', ur: 'بینک ڈپازٹ' },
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
        bdp.bank_name,
        bdp.deposit_slip_number AS account_number,
        bdp.amount_pkr::numeric,
        u.full_name AS deposited_by
      FROM bank_deposits bdp
      JOIN business_days bd ON bd.id = bdp.business_day_id
      JOIN outlets out ON out.id = bd.outlet_id
      LEFT JOIN users u ON u.id = bdp.deposited_by
      WHERE bdp.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY bd.business_date DESC, out.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      amount_pkr: Number(r.amount_pkr),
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

