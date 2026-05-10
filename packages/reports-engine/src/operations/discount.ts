/**
 * O2. operations.discount — Discount Report by Cashier & Reason
 *
 * Groups discount events by the cashier who applied them and the
 * discount type (reason), showing count and total value.
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  cashier_name: string;
  discount_type: string;
  total_discount_pkr: number;
  discount_count: number;
  avg_discount_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'cashier_name', label_en: 'Cashier', type: 'string', sortable: true },
  { key: 'discount_type', label_en: 'Discount Type', type: 'string', sortable: true },
  { key: 'total_discount_pkr', label_en: 'Total Discount', type: 'currency', summable: true },
  { key: 'discount_count', label_en: 'Count', type: 'number', summable: true },
  { key: 'avg_discount_pkr', label_en: 'Avg Discount', type: 'currency', summable: true },
];

export const operationsDiscount: Report<OrderFilters, Row> = {
  key: 'operations.discount',
  title: { en: 'Discount Report by Cashier', ur: 'کیشیر وار ڈسکاؤنٹ رپورٹ' },
  category: 'compliance',
  defaultEnabled: true,
  permissions: ['reports:view:operations'],
  filtersSchema: orderFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: OrderFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    let userFilter = '';
    if (filters.user_ids && filters.user_ids.length > 0) {
      userFilter = `AND od.applied_by = ANY($${params.length + 1})`;
      params.push(filters.user_ids);
    }

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        coalesce(u.full_name, 'Unknown') AS cashier_name,
        od.discount_type,
        coalesce(sum(od.discount_pkr), 0)::numeric AS total_discount_pkr,
        count(od.id)::int AS discount_count,
        coalesce(avg(od.discount_pkr), 0)::numeric AS avg_discount_pkr
      FROM order_discounts od
      JOIN orders o ON o.id = od.order_id
      JOIN outlets out ON out.id = o.outlet_id
      JOIN business_days bd ON bd.id = o.business_day_id
      LEFT JOIN users u ON u.id = od.applied_by
      WHERE od.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
        ${userFilter}
      GROUP BY u.full_name, od.discount_type
      ORDER BY total_discount_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      total_discount_pkr: Number(r.total_discount_pkr),
      discount_count: Number(r.discount_count),
      avg_discount_pkr: Number(r.avg_discount_pkr),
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
