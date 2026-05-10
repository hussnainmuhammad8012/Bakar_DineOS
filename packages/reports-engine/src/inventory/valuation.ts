/**
 * I10. inventory.valuation — Inventory Valuation at WAC
 * Sources: inventory_items, inventory_batches
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  item_id: string;
  sku: string;
  name: string;
  unit: string;
  qty_on_hand: number;
  wac_pkr: number;
  total_value_pkr: number;
  outlet_name: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'sku', label_en: 'SKU', type: 'string', sortable: true },
  { key: 'name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'qty_on_hand', label_en: 'Qty', type: 'number', summable: true },
  { key: 'wac_pkr', label_en: 'WAC', type: 'currency' },
  { key: 'total_value_pkr', label_en: 'Value', type: 'currency', summable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
];

export const inventoryValuation: Report<BaseFilters, Row> = {
  key: 'inventory.valuation',
  title: { en: 'Inventory Valuation (WAC)', ur: 'انوینٹری مالیت' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        ii.id AS item_id,
        ii.sku,
        ii.name,
        ii.unit_of_measure AS unit,
        COALESCE(SUM(ib.qty_on_hand), 0)::numeric AS qty_on_hand,
        COALESCE(ii.wac_pkr, 0)::numeric AS wac_pkr,
        COALESCE(SUM(ib.qty_on_hand * COALESCE(ii.wac_pkr, 0)), 0)::numeric AS total_value_pkr,
        ou.name AS outlet_name
      FROM inventory_items ii
      LEFT JOIN inventory_batches ib
        ON ib.inventory_item_id = ii.id
        AND ib.tenant_id = ii.tenant_id
      LEFT JOIN outlets ou ON ou.id = ii.outlet_id
      WHERE ii.tenant_id = $1
        AND ii.outlet_id = ANY($2)
      GROUP BY ii.id, ii.sku, ii.name, ii.unit_of_measure, ii.wac_pkr, ou.name
      HAVING COALESCE(SUM(ib.qty_on_hand), 0) > 0
      ORDER BY total_value_pkr DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      qty_on_hand: Number(r.qty_on_hand),
      wac_pkr: Number(r.wac_pkr),
      total_value_pkr: Number(r.total_value_pkr),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
