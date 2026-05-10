/**
 * F3. inventory.stock_issue — Stock Issue Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  issued_at: string;
  issue_number: string;
  issued_to: string;
  item_name: string;
  issued_qty: number;
  unit: string;
  unit_cost: number;
  total_cost: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'issued_at', label_en: 'Date', type: 'date', sortable: true },
  { key: 'issue_number', label_en: 'Issue #', type: 'string' },
  { key: 'issued_to', label_en: 'Department', type: 'string', sortable: true },
  { key: 'item_name', label_en: 'Item', type: 'string', sortable: true },
  { key: 'issued_qty', label_en: 'Qty', type: 'number' },
  { key: 'unit', label_en: 'Unit', type: 'string' },
  { key: 'unit_cost', label_en: 'Unit Cost', type: 'currency' },
  { key: 'total_cost', label_en: 'Total Cost', type: 'currency', summable: true },
];

export const inventoryStockIssue: Report<BaseFilters, Row> = {
  key: 'inventory.stock_issue',
  title: { en: 'Stock Issue Report', ur: 'اسٹاک کا اجراء' },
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
        si.issued_at::text,
        si.issue_number,
        si.issued_to,
        ii.name AS item_name,
        sii.issued_qty::numeric,
        ii.unit AS unit,
        sii.unit_cost_pkr::numeric AS unit_cost,
        (sii.issued_qty * sii.unit_cost_pkr)::numeric AS total_cost
      FROM stock_issues si
      JOIN stock_issue_items sii ON sii.stock_issue_id = si.id
      JOIN inventory_items ii ON ii.id = sii.inventory_item_id
      WHERE si.tenant_id = $1 
        AND si.outlet_id = ANY($2)
        AND si.issued_at::date BETWEEN $3 AND $4
      ORDER BY si.issued_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      issued_qty: Number(r.issued_qty),
      unit_cost: Number(r.unit_cost),
      total_cost: Number(r.total_cost),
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

