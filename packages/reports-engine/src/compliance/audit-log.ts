import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  flag_name: string;
  new_value: boolean;
  changed_at: string;
  changed_by: string | null;
  reason: string | null;
}

const columns: ColumnDef<Row>[] = [
  { key: 'flag_name', label_en: 'Flag', type: 'string' },
  { key: 'new_value', label_en: 'Enabled', type: 'boolean', align: 'center' },
  { key: 'changed_at', label_en: 'Changed At', type: 'date', align: 'center' },
  { key: 'changed_by', label_en: 'Changed By', type: 'string' },
  { key: 'reason', label_en: 'Reason', type: 'string' },
];

export const complianceAuditLog: Report<any, Row> = {
  key: 'compliance.audit_log',
  title: { en: 'Audit Log Report', ur: 'آڈٹ لاگ رپورٹ' },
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
         flag_name,
         new_value,
         changed_at::text AS changed_at,
         changed_by::text AS changed_by,
         reason
       FROM compliance_audit_log
       WHERE tenant_id = $1
         AND changed_at::date BETWEEN $2 AND $3
       ORDER BY changed_at DESC`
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
