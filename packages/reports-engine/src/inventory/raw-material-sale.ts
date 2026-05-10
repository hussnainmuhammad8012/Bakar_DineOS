/**
 * F9. inventory.raw_material_sale — Raw Material Sale Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  sold_at: string;
  item_name: string;
  qty: number;
  unit: string;
  unit_price: number;
  total_pkr: number;
  buyer_name: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'sold_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'item_name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty', type: 'number' },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'unit_price', label_en: 'Unit Price', type: 'currency' },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', summable: true },
  { key: 'buyer_name', label_en: 'Buyer', type: 'string' },
];

export const inventoryRawMaterialSale: Report<BaseFilters, Row> = {
  key: 'inventory.raw_material_sale',
  title: { en: 'Raw Material Sale', ur: 'خام مال کی فروخت' },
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
        rms.sold_at::text,
        ii.name AS item_name,
        rms.qty::numeric,
        ii.unit AS unit,
        rms.unit_price_pkr::numeric AS unit_price,
        rms.total_pkr::numeric AS total_price,
        rms.buyer_name,
        rms.payment_method
      FROM raw_material_sales rms
      JOIN inventory_items ii ON ii.id = rms.inventory_item_id
      WHERE rms.tenant_id = $1 
        AND rms.outlet_id = ANY($2)
        AND rms.sold_at::date BETWEEN $3 AND $4
      ORDER BY rms.sold_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty: Number(r.qty),
      unit_price: Number(r.unit_price),
      total_pkr: Number(r.total_pkr),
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

