import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  order_id: string;
  bill_number: string;
  total_pkr: number;
  fbr_status: string | null;
  invoice_number: string | null;
  invoice_submitted_at: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'bill_number', label_en: 'Bill #', type: 'string' },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', align: 'right' },
  { key: 'fbr_status', label_en: 'FBR Status', type: 'string' },
  { key: 'invoice_number', label_en: 'Invoice #', type: 'string' },
  { key: 'invoice_submitted_at', label_en: 'Invoice Date', type: 'date', align: 'center' },
];

export const complianceGap: Report<any, Row> = {
  key: 'compliance.gap',
  title: { en: 'Compliance Gap Report', ur: 'تعمیل میں فرق' },
  category: 'compliance' as any,
  defaultEnabled: true,
  permissions: ['reports:view:compliance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);

    const { rows } = await ctx.pool.query<Row>(
      `SELECT
         o.id AS order_id,
         o.bill_number::text AS bill_number,
         o.total_pkr::numeric AS total_pkr,
         fi.status AS fbr_status,
         fi.invoice_number,
         fi.submitted_at::text AS invoice_submitted_at
       FROM orders o
       LEFT JOIN fiscal_invoices fi
         ON fi.tenant_id = o.tenant_id
        AND fi.order_id = o.id
       WHERE o.tenant_id = $1
         AND o.outlet_id = ANY($2)
         AND o.created_at::date BETWEEN $3 AND $4
         AND (fi.id IS NULL OR fi.status IN ('queued','failed','rejected','requires_manual_review'))
       ORDER BY o.created_at DESC`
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
