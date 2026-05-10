/**
 * F4. inventory.item_consume — Item Consume Report (Theoretical)
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  item_name: string;
  qty_consumed: number;
  unit: string;
  avg_cost: number;
  total_value: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'item_name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'qty_consumed', label_en: 'Qty Consumed', type: 'number', summable: true },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'avg_cost', label_en: 'Avg Cost', type: 'currency' },
  { key: 'total_value', label_en: 'Total Value', type: 'currency', summable: true },
];

export const inventoryItemConsume: Report<BaseFilters, Row> = {
  key: 'inventory.item_consume',
  title: { en: 'Item Consume Report', ur: 'استعمال شدہ آئٹمز' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        ii.name AS item_name,
        sum(oi.qty * ri.qty)::numeric AS qty_consumed,
        ii.unit AS unit,
        ii.cost_per_unit::numeric AS avg_cost,
        sum(oi.qty * ri.qty * ii.cost_per_unit)::numeric AS total_value
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN recipes r ON (r.menu_item_id = oi.menu_item_id AND (r.variant_id = oi.variant_id OR (r.variant_id IS NULL AND oi.variant_id IS NULL)))
      JOIN recipe_ingredients ri ON ri.recipe_id = r.id
      JOIN inventory_items ii ON ii.id = ri.inventory_item_id
      WHERE o.tenant_id = $1 
        AND o.outlet_id = ANY($2)
        AND o.created_at::date BETWEEN $3 AND $4
        AND o.status NOT IN ('voided', 'cancelled')
      GROUP BY ii.id, ii.name, ii.unit, ii.cost_per_unit
      ORDER BY total_value DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty_consumed: Number(r.qty_consumed),
      avg_cost: Number(r.avg_cost),
      total_value: Number(r.total_value),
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

