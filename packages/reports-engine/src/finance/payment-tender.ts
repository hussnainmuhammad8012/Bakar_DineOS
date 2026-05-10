/**
 * F9. finance.payment-tender — Payment Tender Breakdown
 * Sources: orders, payments
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  tender_type: string;
  tx_count: number;
  gross_pkr: number;
  discount_pkr: number;
  net_pkr: number;
  pct_of_total: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'tender_type', label_en: 'Tender', type: 'string', sortable: true },
  { key: 'tx_count', label_en: 'Transactions', type: 'number', summable: true },
  { key: 'gross_pkr', label_en: 'Gross', type: 'currency', summable: true },
  { key: 'discount_pkr', label_en: 'Discounts', type: 'currency', summable: true },
  { key: 'net_pkr', label_en: 'Net', type: 'currency', summable: true },
  { key: 'pct_of_total', label_en: '% of Total', type: 'percentage' },
];

export const financePaymentTender: Report<FinanceFilters, Row> = {
  key: 'finance.payment-tender',
  title: { en: 'Payment Tender Breakdown', ur: 'ادائیگی کی تفصیل' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: financeFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters, ctx): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const orderTypeFilter = filters.order_types?.length
      ? `AND o.order_type = ANY($5)` : '';
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];
    if (filters.order_types?.length) params.push(filters.order_types);

    const { rows: raw } = await ctx.pool.query<Row>(`
      WITH total_net AS (
        SELECT COALESCE(SUM(o.total_pkr), 0)::numeric AS net
        FROM orders o
        WHERE o.tenant_id = $1
          AND o.outlet_id = ANY($2)
          AND o.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
          AND o.status NOT IN ('cancelled','voided')
          ${orderTypeFilter}
      )
      SELECT
        COALESCE(p.payment_method, 'unknown') AS tender_type,
        COUNT(DISTINCT o.id)::int AS tx_count,
        COALESCE(SUM(o.subtotal_pkr), 0)::numeric AS gross_pkr,
        COALESCE(SUM(o.discount_pkr), 0)::numeric AS discount_pkr,
        COALESCE(SUM(o.total_pkr), 0)::numeric AS net_pkr,
        CASE WHEN (SELECT net FROM total_net) > 0
          THEN ROUND((SUM(o.total_pkr) / (SELECT net FROM total_net)) * 100, 2)
          ELSE 0
        END::numeric AS pct_of_total
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id AND p.tenant_id = o.tenant_id
      WHERE o.tenant_id = $1
        AND o.outlet_id = ANY($2)
        AND o.created_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
        AND o.status NOT IN ('cancelled','voided')
        ${orderTypeFilter}
      GROUP BY p.payment_method
      ORDER BY net_pkr DESC
    `, params);

    const rows = raw.map(r => ({
      ...r,
      tx_count: Number(r.tx_count),
      gross_pkr: Number(r.gross_pkr),
      discount_pkr: Number(r.discount_pkr),
      net_pkr: Number(r.net_pkr),
      pct_of_total: Number(r.pct_of_total),
    }));

    const gaps = await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to);
    const summable = columns.filter(c => c.summable).map(c => c.key);
    const totals = computeTotals(rows, summable);

    return { rows, totals, offlineGapDays: gaps, generated_at: new Date().toISOString(), total_rows: rows.length };
  },
};
