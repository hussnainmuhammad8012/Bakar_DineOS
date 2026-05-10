/**
 * F6. inventory.waste_log — Waste Log Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  occurred_at: string;
  item_name: string;
  qty: number;
  unit: string;
  cost_pkr: number;
  reason: string;
  recorded_by: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'item_name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty', type: 'number' },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'cost_pkr', label_en: 'Waste Cost', type: 'currency', summable: true },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'recorded_by', label_en: 'Recorded By', type: 'string' },
];

export const inventoryWasteLog: Report<BaseFilters, Row> = {
  key: 'inventory.waste_log',
  title: { en: 'Waste Log Report', ur: 'ضائع شدہ اشیاء کی لاگ' },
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
        wl.occurred_at::text,
        ii.name AS item_name,
        wl.qty::numeric,
        ii.unit AS unit,
        wl.cost_pkr::numeric,
        wl.reason,
        u.full_name AS recorded_by
      FROM waste_logs wl
      JOIN inventory_items ii ON ii.id = wl.inventory_item_id
      LEFT JOIN users u ON u.id = wl.recorded_by
      WHERE wl.tenant_id = $1 
        AND wl.outlet_id = ANY($2)
        AND wl.occurred_at::date BETWEEN $3 AND $4
      ORDER BY wl.occurred_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      qty: Number(r.qty),
      cost_pkr: Number(r.cost_pkr),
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

