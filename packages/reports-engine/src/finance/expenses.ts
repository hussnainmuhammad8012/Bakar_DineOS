/**
 * D7. finance.expenses — Expense Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  occurred_at: string;
  category_name: string;
  description: string;
  amount_pkr: number;
  outlet_name: string;
  recorded_by: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'category_name', label_en: 'Category', type: 'string', sortable: true },
  { key: 'description', label_en: 'Description', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'recorded_by', label_en: 'Recorded By', type: 'string' },
];

export const financeExpenses: Report<FinanceFilters, Row> = {
  key: 'finance.expenses',
  title: { en: 'Expense Report', ur: 'اخراجات کی رپورٹ' },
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
        e.occurred_at::text,
        ec.name AS category_name,
        e.description,
        e.amount_pkr::numeric,
        out.name AS outlet_name,
        u.full_name AS recorded_by
      FROM expenses e
      JOIN business_days bd ON bd.id = e.business_day_id
      JOIN outlets out ON out.id = bd.outlet_id
      LEFT JOIN expense_categories ec ON ec.id = e.category_id
      LEFT JOIN users u ON u.id = e.recorded_by
      WHERE e.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY e.occurred_at DESC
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

