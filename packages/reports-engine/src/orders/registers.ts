/**
 * B7. orders.registers — Registers Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';

interface Row {
  register_name: string;
  outlet_name: string;
  current_bill_number: number;
  is_active: boolean;
}

const columns: ColumnDef<Row>[] = [
  { key: 'register_name', label_en: 'Register', type: 'string', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'current_bill_number', label_en: 'Current Bill No', type: 'number' },
  { key: 'is_active', label_en: 'Active', type: 'boolean' },
];

export const ordersRegisters: Report<BaseFilters, Row> = {
  key: 'orders.registers',
  title: { en: 'Registers Report', ur: 'رجسٹرز رپورٹ' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        reg.name AS register_name,
        out.name AS outlet_name,
        reg.current_bill_number::int,
        reg.is_active
      FROM registers reg
      JOIN outlets out ON out.id = reg.outlet_id
      WHERE reg.tenant_id = $1 
        AND reg.outlet_id = ANY($2)
      ORDER BY out.name, reg.name
    `, params);

    return {
      rows,
      totals: { _aggregates: {} } as any,
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: rows.length,
    };
  },
};

