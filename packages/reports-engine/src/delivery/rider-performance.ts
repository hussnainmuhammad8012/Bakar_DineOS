import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  rider_name: string;
  total_orders: number;
  delivered_orders: number;
  total_fees: number;
  total_cod: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'rider_name', label_en: 'Rider Name', type: 'string' },
  { key: 'total_orders', label_en: 'Total Orders', type: 'number' },
  { key: 'delivered_orders', label_en: 'Delivered', type: 'number' },
  { key: 'total_fees', label_en: 'Total Fees', type: 'number' },
  { key: 'total_cod', label_en: 'Total COD Collected', type: 'number' },
];

export const deliveryRiderPerformance: Report<any, Row> = {
  key: 'delivery.rider_performance',
  title: { en: 'Rider Performance', ur: 'رائیڈر کی کارکردگی' },
  category: 'delivery' as any,
  defaultEnabled: true,
  permissions: ['reports:view:delivery'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    
    const { rows } = await ctx.pool.query<Row>(
      `SELECT
        r.display_name AS rider_name,
        count(dord.id)::integer AS total_orders,
        sum(case when dord.status = 'delivered' then 1 else 0 end)::integer AS delivered_orders,
        sum(dord.fee_pkr)::numeric AS total_fees,
        sum(dord.cod_pkr)::numeric AS total_cod
      FROM riders r
      LEFT JOIN delivery_orders dord ON dord.rider_id = r.id
      WHERE r.tenant_id = $1 
        AND r.outlet_id = ANY($2)
        AND (dord.created_at IS NULL OR dord.created_at::date BETWEEN $3 AND $4)
      GROUP BY r.id, r.display_name
      ORDER BY total_orders DESC`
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
