import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  item_name: string;
  cancelled_qty: number;
  cancelled_orders: number;
  cancelled_value: number;
  last_cancelled_at: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'item_name', label_en: 'Item', type: 'string' },
  { key: 'cancelled_qty', label_en: 'Qty Cancelled', type: 'number', align: 'right' },
  { key: 'cancelled_orders', label_en: 'Orders', type: 'number', align: 'right' },
  { key: 'cancelled_value', label_en: 'Cancelled Value', type: 'currency', align: 'right' },
  { key: 'last_cancelled_at', label_en: 'Last Cancelled', type: 'date', align: 'center' },
];

export const cancelledItems: Report<any, Row> = {
  key: 'cancelled.items',
  title: { en: 'Cancelled Items Report', ur: 'منسوخ شدہ اشیاء' },
  category: 'cancelled' as any,
  defaultEnabled: true,
  permissions: ['reports:view:cancelled'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);

    const { rows } = await ctx.pool.query<Row>(
      `SELECT
         oi.name AS item_name,
         SUM(oi.qty)::numeric AS cancelled_qty,
         COUNT(DISTINCT oi.order_id)::int AS cancelled_orders,
         SUM(oi.line_total_pkr)::numeric AS cancelled_value,
         MAX(oi.voided_at)::text AS last_cancelled_at
       FROM order_items oi
       WHERE oi.tenant_id = $1
         AND oi.outlet_id = ANY($2)
         AND oi.voided_at::date BETWEEN $3 AND $4
       GROUP BY oi.name
       ORDER BY cancelled_qty DESC, item_name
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
