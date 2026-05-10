import { TrendingUp, TrendingDown, ShoppingCart, Banknote, Users, Timer } from 'lucide-react';
import { clsx } from 'clsx';

interface KpiData {
  revenue_today: number;
  revenue_yesterday: number;
  revenue_last_week: number;
  orders_today: number;
  aov: number;
  table_turnover: number;
}

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return null;
  const pct = ((now - prev) / prev) * 100;
  const pos = pct >= 0;
  return (
    <span className={clsx('flex items-center gap-0.5 text-xs font-semibold', pos ? 'text-emerald-400' : 'text-red-400')}>
      {pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function Tile({ label, value, delta, icon: Icon }: {
  label: string; value: string; delta?: React.ReactNode; icon: React.ElementType;
}) {
  return (
    <div className="kpi-tile">
      <div className="flex items-center justify-between">
        <span className="kpi-label">{label}</span>
        <span className="rounded-brand bg-slate-700/60 p-2">
          <Icon className="h-4 w-4 text-brand-400" />
        </span>
      </div>
      <div className="kpi-value">{value}</div>
      {delta}
    </div>
  );
}

export default function KpiStrip({ data }: { data: KpiData | null }) {
  const fmt = (n: number) =>
    n != null ? `PKR ${n.toLocaleString('en-PK', { maximumFractionDigits: 0 })}` : '—';

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
      <Tile
        label="Revenue Today"
        value={fmt(data?.revenue_today ?? 0)}
        icon={Banknote}
        delta={<Delta now={data?.revenue_today ?? 0} prev={data?.revenue_yesterday ?? 0} />}
      />
      <Tile
        label="Orders Today"
        value={String(data?.orders_today ?? '—')}
        icon={ShoppingCart}
      />
      <Tile
        label="Average Order Value"
        value={fmt(data?.aov ?? 0)}
        icon={Banknote}
      />
      <Tile
        label="Table Turnover"
        value={data?.table_turnover != null ? `${data.table_turnover}×` : '—'}
        icon={Timer}
      />
      <Tile
        label="Staff on Shift"
        value="—"
        icon={Users}
      />
    </div>
  );
}
