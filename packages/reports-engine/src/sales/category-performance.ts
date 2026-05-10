/**
 * A3. sales.category_performance — Category Performance Report
 * Grouped by menu_categories.
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  category_id: string;
  category_name: string;
  category_name_ur: string | null;
  qty: number;
  gross_pkr: number;
  discount_pkr: number;
  net_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'category_name', label_en: 'Category', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty Sold', type: 'number', summable: true },
  { key: 'gross_pkr', label_en: 'Gross Sales', type: 'currency', summable: true },
  { key: 'discount_pkr', label_en: 'Discounts', type: 'currency', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesCategoryPerformance: Report<SalesFilters, Row> = {
  key: 'sales.category_performance',
  title: { en: 'Category Performance', ur: 'زمرہ کی کارکردگی' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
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
        mc.id AS category_id,
        coalesce(mc.name, 'Uncategorized') AS category_name,
        mc.name_ur AS category_name_ur,
        coalesce(sum(oi.qty), 0)::int AS qty,
        coalesce(sum((oi.qty * oi.unit_price_pkr)), 0)::numeric AS gross_pkr,
        coalesce(sum(oi.discount_pkr), 0)::numeric AS discount_pkr,
        coalesce(sum(oi.line_total_pkr), 0)::numeric AS net_pkr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN business_days bd ON bd.id = o.business_day_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      WHERE o.tenant_id = $1 
        AND bd.outlet_id = ANY($2)
        AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled', 'voided', 'refunded')
        ${orderTypeFilter}
      GROUP BY mc.id, mc.name, mc.name_ur
      ORDER BY net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty: Number(r.qty),
      gross_pkr: Number(r.gross_pkr),
      discount_pkr: Number(r.discount_pkr),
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
