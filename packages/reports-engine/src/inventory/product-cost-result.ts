/**
 * F5. inventory.product_cost_result — Product Cost Result Report
 * Detailed ingredient breakdown for recipes.
 */
import type { Report, ItemFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { itemFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  menu_item_name: string;
  ingredient_name: string;
  qty: number;
  unit: string;
  unit_cost: number;
  line_cost: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'menu_item_name', label_en: 'Menu Item', type: 'string', sortable: true },
  { key: 'ingredient_name', label_en: 'Ingredient', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty', type: 'number' },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'unit_cost', label_en: 'Unit Cost', type: 'currency' },
  { key: 'line_cost', label_en: 'Total Cost', type: 'currency', summable: true },
];

export const inventoryProductCostResult: Report<ItemFilters, Row> = {
  key: 'inventory.product_cost_result',
  title: { en: 'Product Cost Result', ur: 'پروڈکٹ کی لاگت کا نتیجہ' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: itemFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: ItemFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        mi.name AS menu_item_name,
        ii.name AS ingredient_name,
        ri.qty::numeric,
        ri.unit,
        ii.cost_per_unit::numeric AS unit_cost,
        (ri.qty * ii.cost_per_unit)::numeric AS line_cost
      FROM menu_items mi
      JOIN recipes r ON r.menu_item_id = mi.id
      JOIN recipe_ingredients ri ON ri.recipe_id = r.id
      JOIN inventory_items ii ON ii.id = ri.inventory_item_id
      WHERE mi.tenant_id = $1
      ORDER BY mi.name ASC, ri.sort_order ASC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty: Number(r.qty),
      unit_cost: Number(r.unit_cost),
      line_cost: Number(r.line_cost),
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

