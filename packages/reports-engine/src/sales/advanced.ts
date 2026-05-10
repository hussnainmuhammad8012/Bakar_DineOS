/**
 * Advanced Sales Reports (A11-A13)
 */
import type { Report, SalesFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { salesFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

// ─── A12. Order Type-Wise Sales ──────────────────────────────────────────────
interface OrderTypeRow {
  order_type: string;
  orders_count: number;
  net_pkr: number;
}

const columnsA12: ColumnDef<OrderTypeRow>[] = [
  { key: 'order_type', label_en: 'Order Type', type: 'string', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
];

export const salesOrderTypeWise: Report<SalesFilters, OrderTypeRow> = {
  key: 'sales.order_type_wise',
  title: { en: 'Order Type-Wise Sales', ur: 'آرڈر کی قسم کے لحاظ سے فروخت' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns: columnsA12,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<OrderTypeRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows } = await ctx.pool.query<OrderTypeRow>(`
      SELECT
        o.order_type,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr
      FROM business_days bd
      JOIN orders o ON o.business_day_id = bd.id
      WHERE o.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      ${orderTypeFilter}
      GROUP BY o.order_type
      ORDER BY net_pkr DESC
    `, params);

    const numericRows = rows.map(r => ({ ...r, orders_count: Number(r.orders_count), net_pkr: Number(r.net_pkr) }));
    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['orders_count', 'net_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};

// ─── A13. Multi-Outlet Comparison ────────────────────────────────────────────
interface MultiOutletRow {
  outlet_name: string;
  orders_count: number;
  net_pkr: number;
  aov_pkr: number;
  is_offline_period: boolean;
}

const columnsA13: ColumnDef<MultiOutletRow>[] = [
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'orders_count', label_en: 'Orders', type: 'number', summable: true },
  { key: 'net_pkr', label_en: 'Net Sales', type: 'currency', summable: true },
  { key: 'aov_pkr', label_en: 'AOV', type: 'currency' },
  { key: 'is_offline_period', label_en: 'Offline Gap Detected', type: 'boolean' },
];

export const salesMultiOutletComparison: Report<SalesFilters, MultiOutletRow> = {
  key: 'sales.multi_outlet_comparison',
  title: { en: 'Multi-Outlet Comparison', ur: 'متعدد آؤٹ لیٹس کا موازنہ' },
  category: 'sales',
  defaultEnabled: true,
  permissions: ['reports:view:sales'],
  filtersSchema: salesFiltersSchema,
  columns: columnsA13,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<MultiOutletRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows } = await ctx.pool.query(`
      SELECT
        o_tbl.name AS outlet_name,
        o_tbl.id AS outlet_id,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS orders_count,
        coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS net_pkr
      FROM outlets o_tbl
      LEFT JOIN business_days bd ON bd.outlet_id = o_tbl.id AND bd.business_date BETWEEN $3 AND $4
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.tenant_id = $1 ${orderTypeFilter}
      WHERE o_tbl.tenant_id = $1 AND o_tbl.id = ANY($2)
      GROUP BY o_tbl.id, o_tbl.name
      ORDER BY net_pkr DESC
    `, params);

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);

    const numericRows = rows.map((r: any) => {
      const orders = Number(r.orders_count);
      const net = Number(r.net_pkr);
      return {
        outlet_name: r.outlet_name,
        orders_count: orders,
        net_pkr: net,
        aov_pkr: orders > 0 ? Number((net / orders).toFixed(2)) : 0,
        is_offline_period: gaps.some(g => g.outlet_id === r.outlet_id),
      };
    });

    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['orders_count', 'net_pkr']),
      offlineGapDays: gaps,
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};
