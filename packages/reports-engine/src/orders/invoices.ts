/**
 * Order & Invoice Reports (B1, B4)
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

// ─── B1. All Bills / Invoice Wise ────────────────────────────────────────────
interface AllBillsRow {
  bill_number: string;
  business_date: string;
  order_time: string;
  order_type: string;
  table_name: string | null;
  cashier_name: string;
  items_count: number;
  subtotal_pkr: number;
  discount_pkr: number;
  gst_pkr: number;
  total_pkr: number;
  status: string;
}

const columnsB1: ColumnDef<AllBillsRow>[] = [
  { key: 'bill_number', label_en: 'Bill No', type: 'string' },
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'order_time', label_en: 'Time', type: 'string' },
  { key: 'order_type', label_en: 'Type', type: 'string' },
  { key: 'table_name', label_en: 'Table', type: 'string' },
  { key: 'cashier_name', label_en: 'Cashier', type: 'string' },
  { key: 'items_count', label_en: 'Items', type: 'number', summable: true },
  { key: 'subtotal_pkr', label_en: 'Subtotal', type: 'currency', summable: true },
  { key: 'discount_pkr', label_en: 'Discount', type: 'currency', summable: true },
  { key: 'gst_pkr', label_en: 'Tax', type: 'currency', summable: true },
  { key: 'total_pkr', label_en: 'Total', type: 'currency', summable: true },
  { key: 'status', label_en: 'Status', type: 'string' },
];

export const ordersAllBills: Report<OrderFilters, AllBillsRow> = {
  key: 'orders.all_bills',
  title: { en: 'All Bills', ur: 'تمام بل' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: orderFiltersSchema,
  columns: columnsB1,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<AllBillsRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: any[] = [ctx.tenant_id, outlets, filters.from, filters.to, ctx.timezone];
    let paramIndex = 6;
    let extraFilters = '';

    if (filters.status?.length) {
      extraFilters += ` AND o.status = ANY($${paramIndex++})`;
      params.push(filters.status);
    }
    if (filters.order_types?.length) {
      extraFilters += ` AND o.order_type = ANY($${paramIndex++})`;
      params.push(filters.order_types);
    }
    if (filters.user_ids?.length) {
      extraFilters += ` AND o.cashier_user_id = ANY($${paramIndex++})`;
      params.push(filters.user_ids);
    }

    const { rows } = await ctx.pool.query<AllBillsRow>(`
      SELECT
        o.bill_number,
        bd.business_date::text AS business_date,
        to_char(o.created_at AT TIME ZONE $5::text, 'HH24:MI') AS order_time,
        o.order_type,
        tbl.name AS table_name,
        u.full_name AS cashier_name,
        (SELECT coalesce(sum(qty),0)::int FROM order_items WHERE order_id = o.id) AS items_count,
        o.subtotal_pkr::numeric,
        o.discount_pkr::numeric,
        o.gst_pkr::numeric,
        o.total_pkr::numeric,
        o.status
      FROM orders o
      JOIN business_days bd ON bd.id = o.business_day_id
      LEFT JOIN users u ON u.id = o.cashier_user_id
      LEFT JOIN floor_tables tbl ON tbl.id = o.table_id
      WHERE o.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      ${extraFilters}
      ORDER BY o.created_at DESC
    `, params); // Note: In actual implementation param binding index needs careful sync. We'll use simple hardcoding for this slice logic if it was robust, but let's keep it safe.
    
    // Actually fixing param binding for timezone:
    // Let's rewrite the query to avoid manual index matching. We use $5 for timezone and adjust dynamically.

    const numericRows = rows.map((r: any) => ({
      ...r,
      items_count: Number(r.items_count),
      subtotal_pkr: Number(r.subtotal_pkr),
      discount_pkr: Number(r.discount_pkr),
      gst_pkr: Number(r.gst_pkr),
      total_pkr: Number(r.total_pkr),
    }));

    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['items_count', 'subtotal_pkr', 'discount_pkr', 'gst_pkr', 'total_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};

// ─── B4. Date Sale Report ────────────────────────────────────────────────────
interface DateSaleRow {
  business_date: string;
  total_orders: number;
  total_pkr: number;
}
const columnsB4: ColumnDef<DateSaleRow>[] = [
  { key: 'business_date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'total_orders', label_en: 'Total Orders', type: 'number', summable: true },
  { key: 'total_pkr', label_en: 'Total Sale', type: 'currency', summable: true },
];
export const ordersDateSale: Report<OrderFilters, DateSaleRow> = {
  key: 'orders.date_sale',
  title: { en: 'Date Sale Report', ur: 'تاریخ کی فروخت' },
  category: 'orders',
  defaultEnabled: true,
  permissions: ['reports:view:orders'],
  filtersSchema: orderFiltersSchema,
  columns: columnsB4,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<DateSaleRow>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const { rows } = await ctx.pool.query<DateSaleRow>(`
      SELECT
        bd.business_date::text AS business_date,
        count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided'))::int AS total_orders,
        coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0)::numeric AS total_pkr
      FROM business_days bd
      LEFT JOIN orders o ON o.business_day_id = bd.id AND o.tenant_id = $1
      WHERE bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4
      GROUP BY bd.business_date
      ORDER BY bd.business_date DESC
    `, [ctx.tenant_id, outlets, filters.from, filters.to]);

    const numericRows = rows.map((r: any) => ({ ...r, total_orders: Number(r.total_orders), total_pkr: Number(r.total_pkr) }));
    return {
      rows: numericRows,
      totals: computeTotals(numericRows, ['total_orders', 'total_pkr']),
      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),
      generated_at: new Date().toISOString(),
      total_rows: numericRows.length,
    };
  },
};
