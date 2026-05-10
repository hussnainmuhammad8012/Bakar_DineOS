/**
 * A15. sales.product-mix — Product Mix Report
 * Sources: orders, order_items, menu_items
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  menu_item_id: string;
  name: string;
  category: string;
  qty_sold: number;
  revenue_pkr: number;
  cost_pkr: number;
  contribution_pct: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'category', label_en: 'Category', type: 'string', sortable: true },
  { key: 'qty_sold', label_en: 'Qty Sold', type: 'number', summable: true },
  { key: 'revenue_pkr', label_en: 'Revenue', type: 'currency', summable: true },
  { key: 'cost_pkr', label_en: 'Cost', type: 'currency', summable: true },
  { key: 'contribution_pct', label_en: '% Mix', type: 'percentage' },
];

export const salesProductMix: Report<SalesFilters, Row> = {
  key: 'sales.product-mix',
  title: { en: 'Product Mix', ur: 'پروڈکٹ مکس' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length
      ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows: raw } = await ctx.pool.query<Row>(`
      WITH total AS (
        SELECT COALESCE(SUM(oi.qty * oi.unit_price_pkr), 0)::numeric AS total_revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.tenant_id = $1
          AND o.outlet_id = ANY($2)
          AND o.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
          AND o.status NOT IN ('cancelled','voided')
          ${orderTypeFilter}
      )
      SELECT
        mi.id AS menu_item_id,
        mi.name,
        COALESCE(mc.name, 'Uncategorized') AS category,
        SUM(oi.qty)::int AS qty_sold,
        COALESCE(SUM(oi.qty * oi.unit_price_pkr), 0)::numeric AS revenue_pkr,
        COALESCE(SUM(oi.qty * COALESCE(mi.cost_price_pkr, 0)), 0)::numeric AS cost_pkr,
        CASE WHEN (SELECT total_revenue FROM total) > 0
          THEN ROUND(
            (SUM(oi.qty * oi.unit_price_pkr) / (SELECT total_revenue FROM total)) * 100, 2
          )
          ELSE 0
        END::numeric AS contribution_pct
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      WHERE o.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND o.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
        AND o.status NOT IN ('cancelled','voided')
        ${orderTypeFilter}
      GROUP BY mi.id, mi.name, mc.name
      ORDER BY revenue_pkr DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      qty_sold: Number(r.qty_sold),
      revenue_pkr: Number(r.revenue_pkr),
      cost_pkr: Number(r.cost_pkr),
      contribution_pct: Number(r.contribution_pct),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
