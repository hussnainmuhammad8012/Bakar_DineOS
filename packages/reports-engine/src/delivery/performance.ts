import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  order_id: string;
  customer_name: string | null;
  platform: string;
  status: string;
  fee_pkr: number;
  cod_pkr: number;
  assigned_at: string | null;
  delivered_at: string | null;
  rider_name: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'customer_name', label_en: 'Customer', type: 'string' },
  { key: 'platform', label_en: 'Platform', type: 'string' },
  { key: 'status', label_en: 'Status', type: 'string' },
  { key: 'fee_pkr', label_en: 'Fee (PKR)', type: 'number' },
  { key: 'cod_pkr', label_en: 'COD (PKR)', type: 'number' },
  { key: 'rider_name', label_en: 'Rider', type: 'string' },
  { key: 'assigned_at', label_en: 'Assigned At', type: 'string' },
  { key: 'delivered_at', label_en: 'Delivered At', type: 'string' },
];

export const deliveryPerformance: Report<any, Row> = {
  key: 'delivery.performance',
  title: { en: 'Delivery Performance', ur: 'ڈیلیوری کی کارکردگی' },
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
        dord.order_id,
        dord.customer_name,
        dord.platform,
        dord.status,
        dord.fee_pkr::numeric,
        dord.cod_pkr::numeric,
        dord.assigned_at::text,
        dord.delivered_at::text,
        r.display_name AS rider_name
      FROM delivery_orders dord
      LEFT JOIN riders r ON r.id = dord.rider_id
      WHERE dord.tenant_id = $1 
        AND dord.outlet_id = ANY($2)
        AND dord.created_at::date BETWEEN $3 AND $4
      ORDER BY dord.created_at DESC`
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
