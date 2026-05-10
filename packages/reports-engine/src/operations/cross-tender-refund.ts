/**
 * OP5. operations.cross-tender-refund — Cross-Tender Refund Report
 * Sources: refunds, orders, payments, users
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  refund_id: string;
  order_id: string;
  plt_number: string;
  original_tender: string;
  refund_tender: string;
  amount_pkr: number;
  reason: string;
  approved_by: string;
  refunded_by: string;
  occurred_at: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Time', type: 'date', sortable: true },
  { key: 'order_id', label_en: 'Order', type: 'string' },
  { key: 'plt_number', label_en: 'PLT', type: 'string' },
  { key: 'original_tender', label_en: 'Original Tender', type: 'string' },
  { key: 'refund_tender', label_en: 'Refund Tender', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'approved_by', label_en: 'Approved By', type: 'string' },
  { key: 'refunded_by', label_en: 'Refunded By', type: 'string' },
];

export const operationsCrossTenderRefund: Report<BaseFilters, Row> = {
  key: 'operations.cross-tender-refund',
  title: { en: 'Cross-Tender Refunds', ur: 'کراس ٹینڈر واپسی' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows: raw } = await ctx.pool.query<Row>(`
      SELECT
        r.id AS refund_id,
        r.order_id,
        o.plt_number,
        COALESCE(op.payment_method, 'unknown') AS original_tender,
        COALESCE(rp.payment_method, 'unknown') AS refund_tender,
        COALESCE(r.amount_pkr, 0)::numeric AS amount_pkr,
        r.reason,
        COALESCE(au.display_name, au.full_name, 'System') AS approved_by,
        COALESCE(ru.display_name, ru.full_name, 'System') AS refunded_by,
        r.created_at::text AS occurred_at
      FROM refunds r
      JOIN orders o ON o.id = r.order_id
      LEFT JOIN payments op ON op.order_id = o.id AND op.is_refund = false
      LEFT JOIN payments rp ON rp.order_id = o.id AND rp.is_refund = true
      LEFT JOIN users au ON au.id = r.approved_by
      LEFT JOIN users ru ON ru.id = r.created_by
      WHERE r.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND r.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY r.created_at DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      amount_pkr: Number(r.amount_pkr),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
