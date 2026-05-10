/**
 * D4. finance.discounted_orders — Discounted Orders Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  bill_number: string;
  business_date: string;
  outlet_name: string;
  discount_type: string;
  discount_pkr: number;
  total_pkr: number;
  status: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'bill_number', label_en: 'Bill No', type: 'string' },
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'discount_type', label_en: 'Discount Type', type: 'string' },
  { key: 'discount_pkr', label_en: 'Discount Amount', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total Bill', type: 'currency', summable: true },
  { key: 'status', label_en: 'Status', type: 'string' },
];

export const financeDiscountedOrders: Report<FinanceFilters, Row> = {
  key: 'finance.discounted_orders',
  title: { en: 'Discounted Orders Report', ur: 'رعایتی آرڈرز' },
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
        o.bill_number,
        bd.business_date::text AS business_date,
        out.name AS outlet_name,
        od.discount_type,
        od.discount_pkr::numeric,
        o.total_pkr::numeric,
        o.status
      FROM order_discounts od
      JOIN orders o ON o.id = od.order_id
      JOIN outlets out ON out.id = o.outlet_id
      JOIN business_days bd ON bd.id = o.business_day_id
      WHERE od.tenant_id = $1 
        AND o.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      ORDER BY o.created_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      discount_pkr: Number(r.discount_pkr),
      total_pkr: Number(r.total_pkr),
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

