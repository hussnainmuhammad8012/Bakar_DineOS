/**
 * I11. inventory.stock-movement — Stock Movement Log
 * Sources: inventory_movements, inventory_items, users
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  movement_id: string;
  occurred_at: string;
  item_name: string;
  sku: string;
  movement_type: string;
  qty: number;
  wac_snapshot_pkr: number;
  reason: string;
  actor_name: string;
  reference_id: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Time', type: 'date', sortable: true },
  { key: 'item_name', label_en: 'Item', type: 'string' },
  { key: 'sku', label_en: 'SKU', type: 'string' },
  { key: 'movement_type', label_en: 'Type', type: 'string' },
  { key: 'qty', label_en: 'Qty', type: 'number', summable: true },
  { key: 'wac_snapshot_pkr', label_en: 'WAC', type: 'currency' },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'actor_name', label_en: 'Actor', type: 'string' },
  { key: 'reference_id', label_en: 'Ref', type: 'string' },
];

export const inventoryStockMovement: Report<BaseFilters, Row> = {
  key: 'inventory.stock-movement',
  title: { en: 'Stock Movement Log', ur: 'اسٹاک کی حرکت' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        im.id AS movement_id,
        im.created_at::text AS occurred_at,
        ii.name AS item_name,
        ii.sku,
        im.movement_type,
        im.qty::numeric AS qty,
        COALESCE(im.wac_snapshot_pkr, 0)::numeric AS wac_snapshot_pkr,
        im.reason,
        COALESCE(u.display_name, u.full_name, 'System') AS actor_name,
        im.reference_id
      FROM inventory_movements im
      JOIN inventory_items ii ON ii.id = im.inventory_item_id
      LEFT JOIN users u ON u.id = im.created_by
      WHERE im.tenant_id = $1
        AND ii.outlet_id = ANY($2)
        AND im.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY im.created_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      qty: Number(r.qty),
      wac_snapshot_pkr: Number(r.wac_snapshot_pkr),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
