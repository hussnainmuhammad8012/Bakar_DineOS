/**
 * E5. due.paid — Due Orders Paid Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  settled_at: string;
  bill_number: string;
  customer_name: string;
  total_due_pkr: number;
  paid_pkr: number;
  outlet_name: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'settled_at', label_en: 'Paid Date', type: 'date', sortable: true },
  { key: 'bill_number', label_en: 'Bill No', type: 'string' },
  { key: 'customer_name', label_en: 'Customer', type: 'string', sortable: true },
  { key: 'total_due_pkr', label_en: 'Total Due', type: 'currency' },
  { key: 'paid_pkr', label_en: 'Amount Paid', type: 'currency', summable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
];

export const duePaid: Report<BaseFilters, Row> = {
  key: 'due.paid',
  title: { en: 'Due Orders Paid', ur: 'ادا شدہ بقایا جات' },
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
        duo.settled_at::text,
        o.bill_number::text,
        coalesce(c.name, duo.customer_name, 'Guest') AS customer_name,
        duo.total_due_pkr::numeric,
        duo.paid_pkr::numeric,
        out.name AS outlet_name
      FROM due_orders duo
      JOIN orders o ON o.id = duo.order_id
      JOIN outlets out ON out.id = duo.outlet_id
      LEFT JOIN customers c ON c.id = duo.customer_id
      WHERE duo.tenant_id = $1 
        AND duo.outlet_id = ANY($2)
        AND duo.settled_at::date BETWEEN $3 AND $4
        AND duo.status = 'settled'
      ORDER BY duo.settled_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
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

