'use client';
/**
 * OwnerDashboard — D-002 (Owner / Admin role)
 *
 * Today's revenue all outlets, delta vs yesterday, branch status grid,
 * voids, cash variance, FBR queue, low stock.
 */
import React, { useEffect, useState } from 'react';
import { useOutletStore } from '@/store/outletStore';

interface KpiData {
  today_revenue: number;
  yesterday_revenue: number;
  order_count: number;
  avg_ticket: number;
  void_count: number;
  void_amount: number;
  cash_variance: number;
  fbr_pending: number;
  low_stock_count: number;
}

interface BranchStatus {
  id: string;
  name: string;
  is_online: boolean;
  active_orders: number;
  today_revenue: number;
  last_seen_at: string | null;
}

function fmt(n: number) {
  return `PKR ${Math.round(n).toLocaleString('en-PK')}`;
}

function delta(today: number, yesterday: number) {
  if (yesterday === 0) return null;
  const pct = ((today - yesterday) / yesterday) * 100;
  return { pct: Math.abs(pct).toFixed(1), up: pct >= 0 };
}

export default function OwnerDashboard({ token }: { token: string }) {
  const { scope } = useOutletStore();
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [branches, setBranches] = useState<BranchStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const outletParam = scope === 'all' ? '' : `?outlet_id=${scope}`;
        const [kpiRes, branchRes] = await Promise.allSettled([
          fetch(`/api/dashboard/kpis${outletParam}`, { credentials: 'include' }),
          fetch('/api/outlets/picker', { credentials: 'include' }),
        ]);
        if (kpiRes.status === 'fulfilled' && kpiRes.value.ok) setKpis(await kpiRes.value.json());
        if (branchRes.status === 'fulfilled' && branchRes.value.ok) setBranches(await branchRes.value.json());
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [scope]);

  const rev = kpis?.today_revenue ?? 0;
  const revDelta = kpis ? delta(kpis.today_revenue, kpis.yesterday_revenue) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Owner Dashboard</h1>
        <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
          {scope === 'all' ? 'All Outlets' : branches.find((b) => b.id === scope)?.name ?? scope}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
        <KpiCard label="Today's Revenue" value={isLoading ? '…' : fmt(rev)} delta={revDelta} icon="💰" accent="#C49A2A" />
        <KpiCard label="Orders Today" value={isLoading ? '…' : String(kpis?.order_count ?? 0)} icon="📋" accent="#22C55E" />
        <KpiCard label="Avg Ticket" value={isLoading ? '…' : fmt(kpis?.avg_ticket ?? 0)} icon="🎟️" accent="#0EA5E9" />
        <KpiCard label="Voids" value={isLoading ? '…' : `${kpis?.void_count ?? 0} (${fmt(kpis?.void_amount ?? 0)})`} icon="🚫" accent="#DC2626" alert={(kpis?.void_count ?? 0) > 0} />
        <KpiCard label="Cash Variance" value={isLoading ? '…' : fmt(kpis?.cash_variance ?? 0)} icon="💵" accent={(kpis?.cash_variance ?? 0) !== 0 ? '#F59E0B' : '#22C55E'} alert={(kpis?.cash_variance ?? 0) !== 0} />
        <KpiCard label="FBR Pending" value={isLoading ? '…' : String(kpis?.fbr_pending ?? 0)} icon="🧾" accent={(kpis?.fbr_pending ?? 0) > 0 ? '#F59E0B' : '#22C55E'} />
        <KpiCard label="Low Stock" value={isLoading ? '…' : String(kpis?.low_stock_count ?? 0)} icon="📦" accent={(kpis?.low_stock_count ?? 0) > 0 ? '#DC2626' : '#22C55E'} alert={(kpis?.low_stock_count ?? 0) > 0} />
      </div>

      <section>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 12px' }}>Branch Status</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          {branches.map((branch) => <BranchCard key={branch.id} branch={branch} />)}
          {branches.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No branches found.</p>}
        </div>
      </section>
    </div>
  );
}

function KpiCard({ label, value, delta: d, icon, accent, alert = false }: {
  label: string; value: string; delta?: { pct: string; up: boolean } | null;
  icon: string; accent: string; alert?: boolean;
}) {
  return (
    <div style={{ padding: '16px 18px', borderRadius: 12, background: 'var(--card)', border: alert ? `1px solid ${accent}44` : '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>{icon}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
      </div>
      <span style={{ fontSize: 22, fontWeight: 900, color: accent, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{value}</span>
      {d && <span style={{ fontSize: 11, color: d.up ? '#22C55E' : '#DC2626', fontWeight: 600 }}>{d.up ? '▲' : '▼'} {d.pct}% vs yesterday</span>}
    </div>
  );
}

function BranchCard({ branch }: { branch: BranchStatus }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 10, background: 'var(--card)', border: branch.is_online ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(220,38,38,0.3)', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: branch.is_online ? '#22C55E' : '#DC2626' }} />
        <span style={{ fontSize: 13, fontWeight: 700, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{branch.name}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted-foreground)' }}>
        <span>{branch.active_orders} active orders</span>
        <span style={{ fontVariantNumeric: 'tabular-nums', color: '#C49A2A', fontWeight: 600 }}>{fmt(branch.today_revenue)}</span>
      </div>
      {!branch.is_online && branch.last_seen_at && (
        <div style={{ fontSize: 11, color: '#DC2626' }}>Last seen: {new Date(branch.last_seen_at).toLocaleTimeString()}</div>
      )}
    </div>
  );
}
