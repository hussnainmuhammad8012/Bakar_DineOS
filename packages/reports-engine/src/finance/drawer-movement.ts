/**
 * F10. finance.drawer-movement — Drawer Movement & Float Drop Reconciliation
 * Sources: cash_drawer_events, cash_drawer_sessions, safe_deposits
 */
import type { Report, BaseFilters, TenantContext, ReportResult, ColumnDef } from '../types.ts';
import { baseFiltersSchema } from '../types.ts';
import { resolveOutlets, detectOfflineGaps, computeTotals } from '../helpers.ts';

interface Row {
  event_type: string;
  session_id: string;
  register_name: string;
  amount_pkr: number;
  reason: string;
  actor_name: string;
  occurred_at: string;
  is_float_drop: boolean;
  safe_deposit_matched: boolean;
}

const columns: ColumnDef<Row>[] = [
  { key: 'occurred_at', label_en: 'Time', type: 'date', sortable: true },
  { key: 'event_type', label_en: 'Type', type: 'string' },
  { key: 'register_name', label_en: 'Register', type: 'string' },
  { key: 'amount_pkr', label_en: 'Amount', type: 'currency', summable: true },
  { key: 'reason', label_en: 'Reason', type: 'string' },
  { key: 'actor_name', label_en: 'Actor', type: 'string' },
  { key: 'is_float_drop', label_en: 'Float Drop', type: 'boolean' },
  { key: 'safe_deposit_matched', label_en: 'Safe Matched', type: 'boolean' },
];

export const financeDrawerMovement: Report<BaseFilters, Row> = {
  key: 'finance.drawer-movement',
  title: { en: 'Drawer Movement', ur: 'کیش دراز کی حرکت' },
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
        cde.event_type,
        cde.session_id,
        COALESCE(pr.name, 'Unknown') AS register_name,
        COALESCE(cde.amount_pkr, 0)::numeric AS amount_pkr,
        cde.reason,
        COALESCE(u.display_name, u.full_name, 'System') AS actor_name,
        cde.occurred_at::text,
        cde.event_type = 'float_drop' AS is_float_drop,
        EXISTS (
          SELECT 1 FROM safe_deposits sd
          WHERE sd.session_id = cde.session_id
            AND sd.tenant_id = cde.tenant_id
            AND sd.amount_pkr = cde.amount_pkr
            AND sd.deposited_at BETWEEN cde.occurred_at AND cde.occurred_at + interval '1 hour'
        ) AS safe_deposit_matched
      FROM cash_drawer_events cde
      LEFT JOIN cash_drawer_sessions cds ON cds.id = cde.session_id
      LEFT JOIN pos_registers pr ON pr.id = cds.register_id
      LEFT JOIN users u ON u.id = cde.actor_id
      WHERE cde.tenant_id = $1
        AND cde.outlet_id = ANY($2)
        AND cde.occurred_at BETWEEN $3::timestamptz AND ($4::date + interval '1 day')::timestamptz
      ORDER BY cde.occurred_at DESC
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
