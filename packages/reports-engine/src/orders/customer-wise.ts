/**
 * B10. orders.customer_wise — Customer-Wise Report
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  customer_name: string;
  customer_phone: string;
  bill_number: string;
  order_type: string;
  total_pkr: number;
  points_earned: number;
  status: string;
  created_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'customer_name', label_en: 'Customer Name', type: 'string', sortable: true },
  { key: 'customer_phone', label_en: 'Phone', type: 'string', sortable: true },
  { key: 'bill_number', label_en: 'Bill No', type: 'string' },
  { key: 'order_type', label_en: 'Type', type: 'string' },
  { key: 'total_pkr', label_en: 'Total Amount', type: 'currency', summable: true },
  { key: 'points_earned', label_en: 'Points', type: 'number', summable: true },
  { key: 'status', label_en: 'Status', type: 'string' },
  { key: 'created_at', label_en: 'Date', type: 'date', sortable: true },
];

export const ordersCustomerWise: Report<OrderFilters, Row> = {
  key: 'orders.customer_wise',
  title: { en: 'Customer-Wise Report', ur: 'گاہک کے لحاظ سے رپورٹ' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: orderFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: OrderFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        coalesce(c.name, 'Guest') AS customer_name,
        coalesce(c.phone, 'N/A') AS customer_phone,
        o.bill_number,
        o.order_type,
        o.total_pkr::numeric,
        coalesce((SELECT sum(points) FROM loyalty_transactions WHERE order_id = o.id AND transaction_type = 'earn'), 0)::numeric AS points_earned,
        o.status,
        o.created_at::text
      FROM orders o
      JOIN business_days bd ON bd.id = o.business_day_id
      LEFT JOIN customers c ON c.id = o.customer_id
      WHERE o.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY o.created_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_pkr: Number(r.total_pkr),
      points_earned: Number(r.points_earned),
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

