import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  submitted_at: string;
  order_id: string;
  invoice_number: string | null;
  tax_authority: string;
  status: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'submitted_at', label_en: 'Date', type: 'string' },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'invoice_number', label_en: 'FBR Invoice #', type: 'string' },
  { key: 'tax_authority', label_en: 'Authority', type: 'string' },
  { key: 'status', label_en: 'Status', type: 'string' },
];

export const complianceFbr: Report<any, Row> = {
  key: 'compliance.fbr',
  title: { en: 'FBR Compliance', ur: 'FBR کی تعمیل' },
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
        fi.submitted_at::text,
        fi.order_id,
        fi.invoice_number,
        fi.tax_authority,
        fi.status
      FROM fiscal_invoices fi
      WHERE fi.tenant_id = $1 
        AND fi.outlet_id = ANY($2)
        AND fi.created_at::date BETWEEN $3 AND $4
      ORDER BY fi.created_at DESC`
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
