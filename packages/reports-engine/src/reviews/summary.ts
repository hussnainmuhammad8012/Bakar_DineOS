import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  outlet_name: string;
  avg_rating: number;
  reviews_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'avg_rating', label_en: 'Avg Rating', type: 'number' },
  { key: 'reviews_count', label_en: 'Total Reviews', type: 'number', summable: true },
];

export const reviewsSummary: Report<BaseFilters, Row> = {
  key: 'reviews.summary',
  title: { en: 'Review Summary', ur: 'جائزہ کا خلاصہ' },
  category: 'reviews' as any,
  defaultEnabled: true,
  permissions: ['reports:view:reviews'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        o.name AS outlet_name,
        coalesce(avg(r.overall_rating), 0)::numeric(3,2) AS avg_rating,
        count(r.id)::int AS reviews_count
      FROM outlets o
      LEFT JOIN review_responses r ON r.outlet_id = o.id AND r.submitted_at::date BETWEEN $3::date AND $4::date
      WHERE o.tenant_id = $1 AND o.id = ANY($2)
      GROUP BY o.id, o.name
      ORDER BY avg_rating DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      avg_rating: Number(r.avg_rating),
      reviews_count: Number(r.reviews_count),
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
