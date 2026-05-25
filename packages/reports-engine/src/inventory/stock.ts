/**
 * F2. inventory.stock — Stock Report
 */
import type { Report, ItemFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { itemFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  sku: string;
  display_name: string;
  kind: string;
  current_stock: number;
  base_unit: string;
  wavg_cost: number;
  stock_value: number;
  reorder_point: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'sku', label_en: 'SKU', type: 'string', sortable: true },
  { key: 'display_name', label_en: 'Item Name', type: 'string', sortable: true },
  { key: 'kind', label_en: 'Kind', type: 'string', sortable: true },
  { key: 'current_stock', label_en: 'Current Stock', type: 'number', sortable: true },
  { key: 'base_unit', label_en: 'Unit', type: 'string' },
  { key: 'wavg_cost', label_en: 'Avg Cost', type: 'currency' },
  { key: 'stock_value', label_en: 'Value', type: 'currency', summable: true },
  { key: 'reorder_point', label_en: 'Min Stock', type: 'number' },
];

export const inventoryStock: Report<ItemFilters, Row> = {
  key: 'inventory.stock',
  title: { en: 'Stock Report', ur: 'اسٹاک رپورٹ' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: itemFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: ItemFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id];

    // Current stock is an absolute state, filter by outlet if applicable
    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        ii.sku,
        ii.display_name,
        ii.kind,
        io.current_stock::numeric AS current_stock,
        ii.base_unit,
        io.wavg_cost_per_base_unit::numeric AS wavg_cost,
        (io.current_stock * io.wavg_cost_per_base_unit)::numeric AS stock_value,
        io.reorder_point::numeric AS reorder_point
      FROM inventory_item_outlets io
      JOIN inventory_items ii ON ii.id = io.inventory_item_id AND ii.tenant_id = io.tenant_id
      WHERE io.tenant_id = $1
        AND io.outlet_id = ANY($2)
        AND io.is_active = true
      ORDER BY ii.display_name ASC
    `, [ctx.tenant_id, outlets]);

    const numericRows = rows.map(r => ({
      ...r,
      current_stock: Number(r.current_stock),
      wavg_cost: Number(r.wavg_cost),
      stock_value: Number(r.stock_value),
      reorder_point: Number(r.reorder_point),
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

