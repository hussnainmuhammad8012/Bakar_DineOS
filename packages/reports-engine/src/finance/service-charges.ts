/**
 * D8. finance.service_charges — Service Charges Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  business_date: string;
  outlet_name: string;
  service_charge_pkr: number;
  orders_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'service_charge_pkr', label_en: 'Service Charges', type: 'currency', summable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
];

export const financeServiceCharges: Report<FinanceFilters, Row> = {
  key: 'finance.service_charges',
  title: { en: 'Service Charges Report', ur: 'سروس چارجز' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: financeFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: FinanceFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        bd.business_date::text AS business_date,
        out.name AS outlet_name,
        coalesce(sum(o.service_charge_pkr), 0)::numeric AS service_charge_pkr,
        count(o.id) FILTER (WHERE o.service_charge_pkr > 0)::int AS orders_count
      FROM business_days bd
      JOIN outlets out ON out.id = bd.outlet_id
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.status NOT IN ('cancelled', 'voided', 'refunded')
      WHERE bd.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
      GROUP BY bd.id, bd.business_date, out.name
      ORDER BY bd.business_date DESC, out.name
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      service_charge_pkr: Number(r.service_charge_pkr),
      orders_count: Number(r.orders_count),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(numericRows, summable);

    return {
      rows: numericRows,
      totals,
      offlineGapDays: gaps,
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};

