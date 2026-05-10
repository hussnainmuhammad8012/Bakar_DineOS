/**
 * I12. inventory.in-transit — In-Transit Stock Report
 * Sources: stock_transfers, stock_transfer_lines, inventory_items
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  transfer_id: string;
  item_name: string;
  sku: string;
  qty: number;
  from_outlet: string;
  to_outlet: string;
  sent_at: string;
  sent_by: string;
  expected_arrival: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'transfer_id', label_en: 'Transfer', type: 'string' },
  { key: 'item_name', label_en: 'Item', type: 'string' },
  { key: 'sku', label_en: 'SKU', type: 'string' },
  { key: 'qty', label_en: 'Qty', type: 'number', summable: true },
  { key: 'from_outlet', label_en: 'From', type: 'string' },
  { key: 'to_outlet', label_en: 'To', type: 'string' },
  { key: 'sent_at', label_en: 'Sent', type: 'date' },
  { key: 'sent_by', label_en: 'Sent By', type: 'string' },
  { key: 'expected_arrival', label_en: 'ETA', type: 'date' },
];

export const inventoryInTransit: Report<BaseFilters, Row> = {
  key: 'inventory.in-transit',
  title: { en: 'In-Transit Stock', ur: 'زیر سفر اسٹاک' },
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
        st.id AS transfer_id,
        ii.name AS item_name,
        ii.sku,
        stl.qty::numeric AS qty,
        from_o.name AS from_outlet,
        to_o.name AS to_outlet,
        st.sent_at::text,
        COALESCE(u.display_name, u.full_name, 'System') AS sent_by,
        COALESCE(st.expected_arrival, st.sent_at + interval '2 days')::text AS expected_arrival
      FROM stock_transfers st
      JOIN stock_transfer_lines stl ON stl.transfer_id = st.id
      JOIN inventory_items ii ON ii.id = stl.inventory_item_id
      LEFT JOIN outlets from_o ON from_o.id = st.from_outlet_id
      LEFT JOIN outlets to_o ON to_o.id = st.to_outlet_id
      LEFT JOIN users u ON u.id = st.sent_by
      WHERE st.tenant_id = $1
        AND st.status = 'in_transit'
        AND (st.from_outlet_id = ANY($2) OR st.to_outlet_id = ANY($2))
      ORDER BY st.sent_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      qty: Number(r.qty),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
