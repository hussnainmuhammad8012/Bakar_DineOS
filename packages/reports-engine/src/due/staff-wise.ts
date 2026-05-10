/**
 * E4. due.staff_wise — Staff-Wise Due Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  staff_name: string;
  total_due_pkr: number;
  paid_pkr: number;
  remaining_pkr: number;
  orders_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'staff_name', label_en: 'Staff Name', type: 'string', sortable: true },
  { key: 'total_due_pkr', label_en: 'Total Due', type: 'currency', summable: true },
  { key: 'paid_pkr', label_en: 'Amount Paid', type: 'currency', summable: true },
  { key: 'remaining_pkr', label_en: 'Remaining Balance', type: 'currency', summable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
];

export const dueStaffWise: Report<BaseFilters, Row> = {
  key: 'due.staff_wise',
  title: { en: 'Staff-Wise Due', ur: 'اسٹاف کے لحاظ سے بقایا' },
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
        coalesce(u.full_name, 'Unknown Staff') AS staff_name,
        sum(duo.total_due_pkr)::numeric AS total_due_pkr,
        sum(duo.paid_pkr)::numeric AS paid_pkr,
        sum(duo.remaining_pkr)::numeric AS remaining_pkr,
        count(duo.id)::int AS orders_count
      FROM due_orders duo
      JOIN orders o ON o.id = duo.order_id
      LEFT JOIN users u ON u.id = o.waiter_user_id
      WHERE duo.tenant_id = $1 
        AND duo.outlet_id = ANY($2)
        AND duo.created_at::date BETWEEN $3 AND $4
      GROUP BY u.id, u.full_name
      ORDER BY remaining_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_due_pkr: Number(r.total_due_pkr),
      paid_pkr: Number(r.paid_pkr),
      remaining_pkr: Number(r.remaining_pkr),
      orders_count: Number(r.orders_count),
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

