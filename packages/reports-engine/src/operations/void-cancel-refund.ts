/**
 * OP1. operations.void-cancel-refund — Combined VCR Report
 * Sources: orders, order_status_history, users
 */
import type { Report, OrderFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { orderFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  event_type: 'void' | 'cancel' | 'refund';
  order_id: string;
  plt_number: string;
  outlet_name: string;
  amount_pkr: number;
  actor_name: string;
  reason: string;
  occurred_at: string;
  items_count: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'event_type', label_en: 'Type', type: 'string', sortable: true },
  { key: 'order_id', label_en: 'Order ID', type: 'string' },
  { key: 'plt_number', label_en: 'PLT', type: 'string' },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'actor_name', label_en: 'Actor', type: 'string' },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'occurred_at', label_en: 'Time', type: 'date' },
  { key: 'items_count', label_en: 'Items', type: 'number' },
];

export const operationsVcr: Report<OrderFilters, Row> = {
  key: 'operations.void-cancel-refund',
  title: { en: 'Void / Cancel / Refund', ur: 'منسوخ / منسوخی / واپسی' },
  category: 'cancelled',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: orderFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        'void' AS event_type,
        o.id AS order_id,
        o.plt_number,
        ou.name AS outlet_name,
        COALESCE(o.total_pkr, 0)::numeric AS amount_pkr,
        COALESCE(u.display_name, u.full_name, 'System') AS actor_name,
        COALESCE(o.void_reason, o.cancel_reason, 'N/A') AS reason,
        COALESCE(o.voided_at, o.cancelled_at, o.updated_at)::text AS occurred_at,
        (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count
      FROM orders o
      LEFT JOIN outlets ou ON ou.id = o.outlet_id
      LEFT JOIN users u ON u.id = COALESCE(o.voided_by, o.cancelled_by)
      WHERE o.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND COALESCE(o.voided_at, o.cancelled_at, o.updated_at) BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
        AND o.status IN ('voided', 'cancelled', 'refunded')

      UNION ALL

      SELECT
        'refund' AS event_type,
        o.id AS order_id,
        o.plt_number,
        ou.name AS outlet_name,
        COALESCE(o.total_pkr, 0)::numeric AS amount_pkr,
        COALESCE(u.display_name, u.full_name, 'System') AS actor_name,
        COALESCE(o.cancel_reason, 'Refund') AS reason,
        COALESCE(o.cancelled_at, o.updated_at)::text AS occurred_at,
        (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count
      FROM orders o
      LEFT JOIN outlets ou ON ou.id = o.outlet_id
      LEFT JOIN users u ON u.id = o.cancelled_by
      WHERE o.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND COALESCE(o.cancelled_at, o.updated_at) BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
        AND o.status = 'refunded'
      ORDER BY occurred_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      amount_pkr: Number(r.amount_pkr),
      items_count: Number(r.items_count),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
