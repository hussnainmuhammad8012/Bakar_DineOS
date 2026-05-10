/**
 * D12. finance.franchise_royalty — Franchise Royalty Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  period_start: string;
  period_end: string;
  outlet_name: string;
  gross_revenue_pkr: number;
  royalty_pkr: number;
  total_due_pkr: number;
  paid_pkr: number;
  status: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'period_start', label_en: 'Start Date', type: 'date', sortable: true },
  { key: 'period_end', label_en: 'End Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'gross_revenue_pkr', label_en: 'Gross Sales', type: 'currency', summable: true },
  { key: 'royalty_pkr', label_en: 'Royalty (Net)', type: 'currency', summable: true },
  { key: 'total_due_pkr', label_en: 'Total Due', type: 'currency', summable: true },
  { key: 'paid_pkr', label_en: 'Paid', type: 'currency', summable: true },
  { key: 'status', label_en: 'Status', type: 'string' },
];

export const financeFranchiseRoyalty: Report<BaseFilters, Row> = {
  key: 'finance.franchise_royalty',
  title: { en: 'Franchise Royalty Report', ur: 'فرنچائز رائلٹی' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        fri.period_start::text,
        fri.period_end::text,
        out.name AS outlet_name,
        fri.gross_revenue_pkr::numeric,
        fri.royalty_pkr::numeric,
        fri.total_due_pkr::numeric,
        fri.paid_pkr::numeric,
        fri.status
      FROM franchise_royalty_invoices fri
      JOIN outlets out ON out.id = fri.outlet_id
      WHERE fri.tenant_id = $1 
        AND fri.outlet_id = ANY($2)
        AND fri.period_start >= $3 
        AND fri.period_end <= $4
      ORDER BY fri.period_start DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      gross_revenue_pkr: Number(r.gross_revenue_pkr),
      royalty_pkr: Number(r.royalty_pkr),
      total_due_pkr: Number(r.total_due_pkr),
      paid_pkr: Number(r.paid_pkr),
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

