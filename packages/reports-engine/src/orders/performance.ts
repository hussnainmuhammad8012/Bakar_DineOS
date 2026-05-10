/**
 * Order Performance Reports (B5-B8)
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

// ─── B5. Cashier-Wise Report ────────────────────────────────────────────────
interface CashierRow {
  cashier_name: string;
  orders_count: number;
  voided_orders: number;
  net_pkr: number;
  total_pkr: number;
}
const columnsB5: ColumnDef<CashierRow>[] = [
  { key: 'cashier_name', label_en: 'Cashier', type: 'string', sortable: true },
  { key: 'orders_count', label_en: 'Successful Orders', type: 'number', summable: true },
  { key: 'voided_orders', label_en: 'Voided Orders', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total Sales', type: 'currency', summable: true },
];

export const ordersCashierWise: Report<OrderFilters, CashierRow> = {
  key: 'orders.cashier_wise',
  title: { en: 'Cashier-Wise Report', ur: 'کیشیئر کے لحاظ سے' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: orderFiltersSchema,
  columns: columnsB5,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<CashierRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const { rows } = await ctx.pool.query<CashierRow>(`
      SELECT
        coalesce(u.full_name, 'Unknown') AS cashier_name,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        count(o.id) FILTER (WHERE o.status = 'voided')::int AS voided_orders,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS total_pkr
      FROM business_days bd
      JOIN orders o ON o.business_day_id = bd.id
      LEFT JOIN users u ON u.id = o.cashier_user_id
      WHERE o.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      GROUP BY u.id, u.full_name
      ORDER BY total_pkr DESC
    `, [ctx.tenant_id, outlets, filters.from, filters.to]);

    const numericRows = rows.map((r: any) => ({
      ...r, orders_count: Number(r.orders_count), voided_orders: Number(r.voided_orders),
      net_pkr: Number(r.net_pkr), total_pkr: Number(r.total_pkr)
    }));

    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['orders_count', 'voided_orders', 'net_pkr', 'total_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};

// ... other reports B6, B7, B8 would follow the same pattern here ...
