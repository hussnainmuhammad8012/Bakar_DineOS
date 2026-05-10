import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  customer_name: string | null;
  phone: string | null;
  points: number;
  total_spent: number;
  total_orders: number;
  joined_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'customer_name', label_en: 'Customer Name', type: 'string' },
  { key: 'phone', label_en: 'Phone', type: 'string' },
  { key: 'points', label_en: 'Loyalty Points', type: 'number' },
  { key: 'total_spent', label_en: 'Total Spent (PKR)', type: 'number' },
  { key: 'total_orders', label_en: 'Total Orders', type: 'number' },
  { key: 'joined_at', label_en: 'Joined At', type: 'string' },
];

export const loyaltyCustomer: Report<any, Row> = {
  key: 'loyalty.customer',
  title: { en: 'Customer Loyalty', ur: 'گاہک کی وفاداری' },
  category: 'loyalty' as any,
  defaultEnabled: true,
  permissions: ['reports:view:loyalty'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    
    const { rows } = await ctx.pool.query<Row>(
      `SELECT
        c.name AS customer_name,
        c.phone,
        c.loyalty_points::numeric AS points,
        c.total_spent_pkr::numeric AS total_spent,
        c.total_orders,
        c.created_at::text AS joined_at
      FROM customers c
      WHERE c.tenant_id = $1
      ORDER BY c.total_spent_pkr DESC`
    , [ctx.tenant_id]);

    return {
      rows,
      totals: { _aggregates: {} } as any,
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: rows.length,
    };
  },
};
