import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  item_name: string;
  review_count: number;
  average_rating: number | null;
  last_reviewed_at: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'item_name', label_en: 'Item', type: 'string' },
  { key: 'review_count', label_en: 'Reviews', type: 'number', align: 'right' },
  { key: 'average_rating', label_en: 'Avg Rating', type: 'number', align: 'right' },
  { key: 'last_reviewed_at', label_en: 'Last Reviewed', type: 'date', align: 'center' },
];

export const reviewsItemWise: Report<any, Row> = {
  key: 'reviews.item_wise',
  title: { en: 'Item-Wise Reviews', ur: 'آئٹم کے لحاظ سے جائزے' },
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
         oi.name AS item_name,
         COUNT(DISTINCT r.id)::int AS review_count,
         ROUND(AVG(r.overall_rating)::numeric, 2) AS average_rating,
         MAX(r.submitted_at)::text AS last_reviewed_at
       FROM review_responses r
       JOIN order_items oi
         ON oi.tenant_id = r.tenant_id
        AND oi.order_id = r.order_id
       WHERE r.tenant_id = $1
         AND r.outlet_id = ANY($2)
         AND r.submitted_at::date BETWEEN $3 AND $4
       GROUP BY oi.name
       ORDER BY review_count DESC, item_name
       LIMIT 200`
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
