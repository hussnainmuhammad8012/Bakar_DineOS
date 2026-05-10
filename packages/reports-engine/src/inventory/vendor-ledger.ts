/**
 * F7. inventory.vendor_ledger — Vendor Ledger Report
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  date: string;
  vendor_name: string;
  reference: string;
  type: string;
  debit_pkr: number;
  credit_pkr: number;
  balance_pkr: number;
}

const columns: ColumnDef<Row>[] = [
  { key: 'date', label_en: 'Date', type: 'date', sortable: true },
  { key: 'vendor_name', label_en: 'Vendor', type: 'string', sortable: true },
  { key: 'reference', label_en: 'Ref #', type: 'string' },
  { key: 'type', label_en: 'Type', type: 'string' },
  { key: 'debit_pkr', label_en: 'Debit', type: 'currency', summable: true },
  { key: 'credit_pkr', label_en: 'Credit', type: 'currency', summable: true },
  { key: 'balance_pkr', label_en: 'Balance', type: 'currency' },
];

export const inventoryVendorLedger: Report<BaseFilters, Row> = {
  key: 'inventory.vendor_ledger',
  title: { en: 'Vendor Ledger', ur: 'وینڈر کا کھاتہ' },
  category: 'inventory',
  defaultEnabled: true,
  permissions: ['reports:view:inventory'],
  filtersSchema: baseFiltersSchema,
  columns,
  exportFormats: ['csv', 'pdf', 'json'],

  async build(filters: BaseFilters, ctx: TenantContext): Promise<ReportResult<Row>> {
    const outlets = resolveOutlets(ctx, filters.outlet_ids);
    const params: unknown[] = [ctx.tenant_id, filters.from, filters.to];

    // Union of POs (Credit) and Payments (Debit)
    const { rows } = await ctx.pool.query<Row>(`
      SELECT
        occurred_at::text AS date,
        vendor_name,
        reference,
        type,
        debit_pkr::numeric,
        credit_pkr::numeric,
        SUM(credit_pkr - debit_pkr) OVER (PARTITION BY vendor_name ORDER BY occurred_at) AS balance_pkr
      FROM (
        -- Purchases (Credit - we owe them)
        SELECT
          po.created_at AS occurred_at,
          s.name AS vendor_name,
          po.po_number AS reference,
          'Purchase' AS type,
          0 AS debit_pkr,
          po.total_pkr AS credit_pkr
        FROM purchase_orders po
        JOIN suppliers s ON s.id = po.supplier_id
        WHERE po.tenant_id = $1 AND po.created_at::date BETWEEN $2 AND $3

        UNION ALL

        -- Payments (Debit - we paid them)
        SELECT
          vp.paid_at AS occurred_at,
          s.name AS vendor_name,
          vp.reference_number AS reference,
          'Payment' AS type,
          vp.amount_pkr AS debit_pkr,
          0 AS credit_pkr
        FROM vendor_payments vp
        JOIN suppliers s ON s.id = vp.supplier_id
        WHERE vp.tenant_id = $1 AND vp.paid_at::date BETWEEN $2 AND $3
      ) ledger
      ORDER BY occurred_at DESC
    `, params);

    const numericRows = rows.map(r => ({
      ...r,
      debit_pkr: Number(r.debit_pkr),
      credit_pkr: Number(r.credit_pkr),
      balance_pkr: Number(r.balance_pkr),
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

