import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  order_id: string | null;
  customer_name: string | null;
  transaction_type: string;
  points: number;
  occurred_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Date', type: 'string' },
  { key: 'customer_name', label_en: 'Customer', type: 'string' },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'transaction_type', label_en: 'Type', type: 'string' },
  { key: 'points', label_en: 'Points', type: 'number' },
];

export const loyaltyCampaignRedemption: Report<any, Row> = {
  key: 'loyalty.campaign_redemption',
  title: { en: 'Campaign Redemption', ur: 'مہم کی رعایت' },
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
        lt.order_id,
        c.name AS customer_name,
        lt.transaction_type,
        lt.points::numeric,
        lt.created_at::text AS occurred_at
      FROM loyalty_transactions lt
      JOIN customers c ON c.id = lt.customer_id
      WHERE lt.tenant_id = $1
        AND lt.created_at::date BETWEEN $2 AND $3
      ORDER BY lt.created_at DESC`
    , [ctx.tenant_id, filters.from, filters.to]);

    return {
      rows,
      totals: { _aggregates: {} } as any,
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: rows.length,
    };
  },
};
