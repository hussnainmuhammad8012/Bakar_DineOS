import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  submitted_at: string;
  order_id: string | null;
  customer_name: string | null;
  overall_rating: number;
  comment: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'submitted_at', label_en: 'Date', type: 'string' },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'customer_name', label_en: 'Customer', type: 'string' },
  { key: 'overall_rating', label_en: 'Rating', type: 'number' },
  { key: 'comment', label_en: 'Comment', type: 'string' },
];

export const reviewsOrderWise: Report<any, Row> = {
  key: 'reviews.order_wise',
  title: { en: 'Order-Wise Reviews', ur: 'آرڈر کے لحاظ سے جائزے' },
  category: 'reviews' as any,
  defaultEnabled: true,
  permissions: ['reports:view:reviews'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    
    const { rows } = await ctx.pool.query<Row>(
      `SELECT 
        r.submitted_at::text,
        r.order_id,
        c.name AS customer_name,
        r.overall_rating,
        r.comment
      FROM review_responses r
      LEFT JOIN customers c ON c.id = r.customer_id
      WHERE r.tenant_id = $1 
        AND r.outlet_id = ANY($2)
        AND r.submitted_at::date BETWEEN $3 AND $4
      ORDER BY r.submitted_at DESC`
    , [ctx.tenant_id, outlets, filters.from, filters.to]);

    return {
      rows,
      totals: { _aggregates: {} } as any,
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: rows.length,
    };
  },
};
