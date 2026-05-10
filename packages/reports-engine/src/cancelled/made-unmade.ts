import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  order_id: string;
  item_name: string;
  qty: number;
  unit_price_pkr: number;
  line_total_pkr: number;
  cancelled_at: string;
  made_status: string;
  void_reason: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'cancelled_at', label_en: 'Cancelled Date', type: 'date', align: 'center' },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'item_name', label_en: 'Item', type: 'string' },
  { key: 'qty', label_en: 'Qty', type: 'number', align: 'right' },
  { key: 'unit_price_pkr', label_en: 'Unit Price', type: 'currency', align: 'right' },
  { key: 'line_total_pkr', label_en: 'Line Total', type: 'currency', align: 'right' },
  { key: 'made_status', label_en: 'Made / Unmade', type: 'string', align: 'center' },
  { key: 'void_reason', label_en: 'Reason', type: 'string' },
];

export const cancelledMadeUnmade: Report<any, Row> = {
  key: 'cancelled.made_unmade',
  title: { en: 'Made/Unmade Food Order', ur: 'تیار/غیر تیار کھانے کا آرڈر' },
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
         oi.order_id,
         oi.name AS item_name,
         oi.qty::numeric AS qty,
         oi.unit_price_pkr::numeric AS unit_price_pkr,
         oi.line_total_pkr::numeric AS line_total_pkr,
         oi.voided_at::text AS cancelled_at,
         CASE
           WHEN oi.ready_at IS NOT NULL OR oi.kitchen_status IN ('ready','served') THEN 'Made'
           ELSE 'Unmade'
         END AS made_status,
         oi.void_reason
       FROM order_items oi
       WHERE oi.tenant_id = $1
         AND oi.outlet_id = ANY($2)
         AND oi.voided_at::date BETWEEN $3 AND $4
       ORDER BY oi.voided_at DESC`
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
