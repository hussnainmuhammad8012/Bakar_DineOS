/**
 * V3. variants.wise_summary — Variant-Wise Summary Report
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  item_name: string;
  variants_count: number;
  total_qty: number;
  net_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'item_name', label_en: 'Item Name', type: 'string', sortable: true },
  { key: 'variants_count', label_en: 'Active Variants', type: 'number' },
  { key: 'total_qty', label_en: 'Total Qty Sold', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Total Net Sales', type: 'currency', summable: true },
];

export const variantsWiseSummary: Report<SalesFilters, Row> = {
  key: 'variants.wise_summary',
  title: { en: 'Variant-Wise Summary', ur: 'ویریئنٹ خلاصہ' },
  category: 'variants',
  defaultEnabled: true,
  permissions: ['reports:view:variants'],
  filtersSchema: salesFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: SalesFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        mi.name AS item_name,
        count(DISTINCT iv.id)::int AS variants_count,
        coalesce(sum(oi.qty), 0)::int AS total_qty,
        coalesce(sum(oi.line_total_pkr), 0)::numeric AS net_pkr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN business_days bd ON bd.id = o.business_day_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      JOIN item_variants iv ON iv.id = oi.variant_id
      WHERE o.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled', 'voided', 'refunded')
        ${orderTypeFilter}
      GROUP BY mi.id, mi.name
      ORDER BY net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      variants_count: Number(r.variants_count),
      total_qty: Number(r.total_qty),
      net_pkr: Number(r.net_pkr),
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

