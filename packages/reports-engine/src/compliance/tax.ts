import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  submitted_at: string;
  order_id: string;
  bill_number: string;
  gst_pkr: number;
  service_charge_pkr: number;
  total_pkr: number;
  tax_authority: string | null;
  invoice_number: string | null;
  fbr_status: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'submitted_at', label_en: 'Date', type: 'date', align: 'center' },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'bill_number', label_en: 'Bill #', type: 'string' },
  { key: 'gst_pkr', label_en: 'GST', type: 'currency', align: 'right' },
  { key: 'service_charge_pkr', label_en: 'Service Charge', type: 'currency', align: 'right' },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', align: 'right' },
  { key: 'tax_authority', label_en: 'Tax Authority', type: 'string' },
  { key: 'invoice_number', label_en: 'Invoice #', type: 'string' },
  { key: 'fbr_status', label_en: 'FBR Status', type: 'string' },
];

export const complianceTax: Report<any, Row> = {
  key: 'compliance.tax',
  title: { en: 'Tax Report', ur: 'ٹیکس رپورٹ' },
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
         o.created_at::text AS submitted_at,
         o.id AS order_id,
         o.bill_number::text AS bill_number,
         o.gst_pkr::numeric AS gst_pkr,
         o.service_charge_pkr::numeric AS service_charge_pkr,
         o.total_pkr::numeric AS total_pkr,
         fi.tax_authority,
         fi.invoice_number,
         fi.status AS fbr_status
       FROM orders o
       LEFT JOIN fiscal_invoices fi
         ON fi.tenant_id = o.tenant_id
        AND fi.order_id = o.id
       WHERE o.tenant_id = $1
         AND o.outlet_id = ANY($2)
         AND o.created_at::date BETWEEN $3 AND $4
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
