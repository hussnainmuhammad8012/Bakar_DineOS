/**
 * E2. due.customer_wise — Customer-Wise Due Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  customer_name: string;
  customer_phone: string;
  total_due_pkr: number;
  paid_pkr: number;
  remaining_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'customer_name', label_en: 'Customer Name', type: 'string', sortable: true },
  { key: 'customer_phone', label_en: 'Phone', type: 'string', sortable: true },
  { key: 'total_due_pkr', label_en: 'Total Due', type: 'currency', summable: true },
  { key: 'paid_pkr', label_en: 'Amount Paid', type: 'currency', summable: true },
  { key: 'remaining_pkr', label_en: 'Remaining Balance', type: 'currency', summable: true },
];

export const dueCustomerWise: Report<BaseFilters, Row> = {
  key: 'due.customer_wise',
  title: { en: 'Customer-Wise Due', ur: 'گاہک کے لحاظ سے بقایا' },
  category: 'due',
  defaultEnabled: true,
  permissions: ['reports:view:due'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        coalesce(c.name, duo.customer_name, 'Guest') AS customer_name,
        coalesce(c.phone, duo.customer_phone, 'N/A') AS customer_phone,
        sum(duo.total_due_pkr)::numeric AS total_due_pkr,
        sum(duo.paid_pkr)::numeric AS paid_pkr,
        sum(duo.remaining_pkr)::numeric AS remaining_pkr
      FROM due_orders duo
      LEFT JOIN customers c ON c.id = duo.customer_id
      WHERE duo.tenant_id = $1 
        AND duo.outlet_id = ANY($2)
        AND duo.created_at::date BETWEEN $3 AND $4
      GROUP BY c.id, c.name, duo.customer_name, c.phone, duo.customer_phone
      ORDER BY remaining_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_due_pkr: Number(r.total_due_pkr),
      paid_pkr: Number(r.paid_pkr),
      remaining_pkr: Number(r.remaining_pkr),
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

