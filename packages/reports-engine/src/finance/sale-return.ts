/**
 * D10. finance.sale_return — Sale Return Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  created_at: string;
  outlet_name: string;
  original_bill_number: string;
  total_return_pkr: number;
  reason: string;
  processed_by: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'created_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'original_bill_number', label_en: 'Original Bill No', type: 'string' },
  { key: 'total_return_pkr', label_en: 'Return Amount', type: 'currency', summable: true },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'processed_by', label_en: 'Processed By', type: 'string' },
];

export const financeSaleReturn: Report<FinanceFilters, Row> = {
  key: 'finance.sale_return',
  title: { en: 'Sale Return Report', ur: 'فروخت کی واپسی' },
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
        sr.created_at::text,
        out.name AS outlet_name,
        o.bill_number AS original_bill_number,
        sr.total_return_pkr::numeric,
        sr.reason,
        u.full_name AS processed_by
      FROM sale_returns sr
      JOIN outlets out ON out.id = sr.outlet_id
      JOIN orders o ON o.id = sr.original_order_id
      LEFT JOIN users u ON u.id = sr.processed_by
      WHERE sr.tenant_id = $1 
        AND sr.outlet_id = ANY($2)
        AND sr.created_at::date BETWEEN $3 AND $4
      ORDER BY sr.created_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_return_pkr: Number(r.total_return_pkr),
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

