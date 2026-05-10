/**
 * D9. finance.void_refund — Void & Refund Report
 */
import type { Report, FinanceFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { financeFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  occurred_at: string;
  type: 'void' | 'refund';
  outlet_name: string;
  bill_number: string;
  amount_pkr: number;
  reason: string;
  staff_name: string;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Date/Time', type: 'date', sortable: true },
  { key: 'type', label_en: 'Type', type: 'string', sortable: true },
  { key: 'outlet_name', label_en: 'Outlet', type: 'string', sortable: true },
  { key: 'bill_number', label_en: 'Bill No', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'staff_name', label_en: 'Approved By', type: 'string' },
];

export const financeVoidRefund: Report<FinanceFilters, Row> = {
  key: 'finance.void_refund',
  title: { en: 'Void & Refund Report', ur: 'منسوخ اور ریفنڈ رپورٹ' },
  category: 'finance',
  defaultEnabled: true,
  permissions: ['reports:view:finance'],
  filtersSchema: financeFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: FinanceFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, outlets, filters.from, filters.to];

    const { rows } = await ctx.pool.query<Row>(`
      (
        SELECT
          v.occurred_at::text,
          'void' as type,
          out.name AS outlet_name,
          o.bill_number,
          v.amount_pkr::numeric,
          v.reason,
          u.full_name AS staff_name
        FROM voids v
        JOIN outlets out ON out.id = v.outlet_id
        JOIN orders o ON o.id = v.order_id
        LEFT JOIN users u ON u.id = v.approved_by
        WHERE v.tenant_id = $1 
          AND v.outlet_id = ANY($2)
          AND v.occurred_at::date BETWEEN $3 AND $4
      )
      UNION ALL
      (
        SELECT
          r.processed_at::text as occurred_at,
          'refund' as type,
          out.name AS outlet_name,
          o.bill_number,
          r.amount_pkr::numeric,
          r.reason,
          u.full_name AS staff_name
        FROM refunds r
        JOIN outlets out ON out.id = r.outlet_id
        JOIN orders o ON o.id = r.order_id
        LEFT JOIN users u ON u.id = r.approved_by
        WHERE r.tenant_id = $1 
          AND r.outlet_id = ANY($2)
          AND r.processed_at::date BETWEEN $3 AND $4
      )
      ORDER BY occurred_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      amount_pkr: Number(r.amount_pkr),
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

