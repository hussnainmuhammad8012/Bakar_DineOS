/**
 * Advanced Hourly Sales Reports (A7-A9)
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

// ─── A8. Hourly Sales by Category ──────────────────────────────────────────────
interface HourlyCategoryRow {
  hour_of_day: number;
  category_name: string;
  qty: number;
  net_pkr: number;
}

const columnsA8: ColumnDef<HourlyCategoryRow>[] = [
  { key: 'hour_of_day', label_en: 'Hour (24h)', type: 'number', sortable: true },
  { key: 'category_name', label_en: 'Category', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty Sold', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesHourlyByCategory: Report<SalesFilters, HourlyCategoryRow> = {
  key: 'sales.hourly_by_category',
  title: { en: 'Hourly Sales by Category', ur: 'زمرہ کے لحاظ سے گھنٹہ وار فروخت' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns: columnsA8,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<HourlyCategoryRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: any[] = [ctx.tenant_id, outlets, filters.from, filters.to, ctx.timezone];
    let orderTypeFilter = '';
    if (filters.order_types?.length) {
      orderTypeFilter = `AND o.order_type = ANY($6)`;
      params.push(filters.order_types);
    }

    const { rows } = await ctx.pool.query<HourlyCategoryRow>(`
      SELECT
        EXTRACT(HOUR FROM o.created_at AT TIME ZONE $5::text)::int AS hour_of_day,
        coalesce(mc.name, 'Uncategorized') AS category_name,
        coalesce(sum(oi.qty), 0)::int AS qty,
        coalesce(sum(oi.line_total_pkr), 0)::numeric AS net_pkr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN business_days bd ON bd.id = o.business_day_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      WHERE o.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled','voided','refunded')
        ${orderTypeFilter}
      GROUP BY hour_of_day, mc.name
      ORDER BY hour_of_day, net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({ ...r, qty: Number(r.qty), net_pkr: Number(r.net_pkr) }));
    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['qty', 'net_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};

// ─── A9. Hourly Sales by Item ──────────────────────────────────────────────────
interface HourlyItemRow {
  hour_of_day: number;
  item_name: string;
  qty: number;
  net_pkr: number;
}

const columnsA9: ColumnDef<HourlyItemRow>[] = [
  { key: 'hour_of_day', label_en: 'Hour (24h)', type: 'number', sortable: true },
  { key: 'item_name', label_en: 'Item Name', type: 'string', sortable: true },
  { key: 'qty', label_en: 'Qty Sold', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesHourlyByItem: Report<SalesFilters, HourlyItemRow> = {
  key: 'sales.hourly_by_item',
  title: { en: 'Hourly Sales by Item', ur: 'آئٹم کے لحاظ سے گھنٹہ وار فروخت' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns: columnsA9,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<HourlyItemRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: any[] = [ctx.tenant_id, outlets, filters.from, filters.to, ctx.timezone];
    let orderTypeFilter = '';
    if (filters.order_types?.length) {
      orderTypeFilter = `AND o.order_type = ANY($6)`;
      params.push(filters.order_types);
    }

    const { rows } = await ctx.pool.query<HourlyItemRow>(`
      SELECT
        EXTRACT(HOUR FROM o.created_at AT TIME ZONE $5::text)::int AS hour_of_day,
        mi.name AS item_name,
        coalesce(sum(oi.qty), 0)::int AS qty,
        coalesce(sum(oi.line_total_pkr), 0)::numeric AS net_pkr
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN business_days bd ON bd.id = o.business_day_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE o.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
        AND o.status NOT IN ('cancelled','voided','refunded')
        ${orderTypeFilter}
      GROUP BY hour_of_day, mi.id, mi.name
      ORDER BY hour_of_day, net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({ ...r, qty: Number(r.qty), net_pkr: Number(r.net_pkr) }));
    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['qty', 'net_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};
