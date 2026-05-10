/**
 * F4. inventory.product_cost — Product Cost Report
 * Cost composition per menu item based on current moving average costs.
 */
import type { Report, ItemFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { itemFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  menu_item_id: string;
  item_name: string;
  category_name: string;
  price_pkr: number;
  cost_pkr: number;
  margin_pkr: number;
  margin_pct: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'item_name', label_en: 'Item Name', type: 'string', sortable: true },
  { key: 'category_name', label_en: 'Category', type: 'string', sortable: true },
  { key: 'price_pkr', label_en: 'Selling Price', type: 'currency' },
  { key: 'cost_pkr', label_en: 'Recipe Cost', type: 'currency' },
  { key: 'margin_pkr', label_en: 'Margin (PKR)', type: 'currency' },
  { key: 'margin_pct', label_en: 'Margin (%)', type: 'percentage', sortable: true },
];

export const inventoryProductCost: Report<ItemFilters, Row> = {
  key: 'inventory.product_cost',
  title: { en: 'Product Costing', ur: 'پروڈکٹ کی قیمت' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: itemFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: ItemFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id];

    // Compute cost by unrolling recipes and joining with current average cost from inventory
    const { rows } = await ctx.pool.query<Row>(`
      WITH item_costs AS (
        SELECT 
          mi.id AS menu_item_id,
          mi.name AS item_name,
          mc.name AS category_name,
          mi.base_price_pkr AS price_pkr,
          coalesce(sum(ri.qty * ii.cost_per_unit), 0) AS cost_pkr
        FROM menu_items mi
        LEFT JOIN menu_categories mc ON mc.id = mi.category_id
        LEFT JOIN recipes r ON r.menu_item_id = mi.id
        LEFT JOIN recipe_ingredients ri ON ri.recipe_id = r.id
        LEFT JOIN inventory_items ii ON ii.id = ri.inventory_item_id
        WHERE mi.tenant_id = $1
        GROUP BY mi.id, mi.name, mc.name, mi.base_price_pkr
      )
      SELECT 
        menu_item_id,
        item_name,
        coalesce(category_name, 'Uncategorized') AS category_name,
        price_pkr::numeric,
        cost_pkr::numeric,
        (price_pkr - cost_pkr)::numeric AS margin_pkr,
        CASE WHEN price_pkr > 0 THEN ((price_pkr - cost_pkr) / price_pkr * 100) ELSE 0 END::numeric AS margin_pct
      FROM item_costs
      ORDER BY margin_pct ASC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      price_pkr: Number(r.price_pkr),
      cost_pkr: Number(r.cost_pkr),
      margin_pkr: Number(r.margin_pkr),
      margin_pct: Number(r.margin_pct),
    }));

    // Inventory cost is current-state, not historical, so offline gaps are just general context
    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);

    return {
      rows: numericRows,
      totals: { _aggregates: {} }, // Averages aren't summed
      offlineGapDays: gaps,
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};
