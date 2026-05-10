/**
 * F8. inventory.purchase_detail — Purchase Detail Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  created_at: string;
  po_number: string;
  vendor_name: string;
  item_name: string;
  ordered_qty: number;
  received_qty: number;
  unit_price: number;
  total_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'created_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'po_number', label_en: 'PO #', type: 'string' },
  { key: 'vendor_name', label_en: 'Vendor', type: 'string', sortable: true },
  { key: 'item_name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'ordered_qty', label_en: 'Ordered', type: 'number' },
  { key: 'received_qty', label_en: 'Received', type: 'number' },
  { key: 'unit_price', label_en: 'Unit Price', type: 'currency' },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', summable: true },
];

export const inventoryPurchaseDetail: Report<BaseFilters, Row> = {
  key: 'inventory.purchase_detail',
  title: { en: 'Purchase Detail', ur: 'خریداری کی تفصیل' },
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
        po.created_at::text,
        po.po_number,
        s.name AS vendor_name,
        ii.name AS item_name,
        poi.ordered_qty::numeric,
        poi.received_qty::numeric,
        poi.unit_price_pkr::numeric AS unit_price,
        poi.total_pkr::numeric AS total_pkr
      FROM purchase_orders po
      JOIN purchase_order_items poi ON poi.purchase_order_id = po.id
      JOIN suppliers s ON s.id = po.supplier_id
      JOIN inventory_items ii ON ii.id = poi.inventory_item_id
      WHERE po.tenant_id = $1 
        AND po.outlet_id = ANY($2)
        AND po.created_at::date BETWEEN $3 AND $4
      ORDER BY po.created_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      ordered_qty: Number(r.ordered_qty),
      received_qty: Number(r.received_qty),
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

