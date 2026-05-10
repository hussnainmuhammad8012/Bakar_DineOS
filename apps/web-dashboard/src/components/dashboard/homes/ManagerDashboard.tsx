'use client';
/**
 * ManagerDashboard — D-002 (Outlet Manager role)
 *
 * Single-outlet view: active orders, staff on shift, KPIs, FBR pending.
 */
import React, { useEffect, useState } from 'react';
import { useOutletStore } from '@/store/outletStore';

function fmt(n: number) { return `PKR ${Math.round(n).toLocaleString('en-PK')}`; }
function relTime(dateStr: string) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (diff < 1) return 'just now';
  if (diff < 60) return `${diff}m ago`;
  return `${Math.floor(diff / 60)}h ${diff % 60}m ago`;
}

interface ActiveOrder { id: string; order_number: string; order_type: string; table_name?: string; item_count: number; total: number; created_at: string; }
interface StaffMember { id: string; full_name: string; role: string; shift_start: string; }

export default function ManagerDashboard({ token }: { token: string }) {
  const { scope } = useOutletStore();
  const [orders, setOrders] = useState<ActiveOrder[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [kpis, setKpis] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const outletParam = scope !== 'all' ? `?outlet_id=${scope}` : '';
        const [ordersRes, staffRes, kpiRes] = await Promise.allSettled([
          fetch(`/api/orders/active${outletParam}`, { credentials: 'include' }),
          fetch(`/api/shifts/active${outletParam}`, { credentials: 'include' }),
          fetch(`/api/dashboard/kpis${outletParam}`, { credentials: 'include' }),
        ]);
        if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) { const d = await ordersRes.value.json(); setOrders(d.orders ?? d ?? []); }
        if (staffRes.status === 'fulfilled' && staffRes.value.ok) { const d = await staffRes.value.json(); setStaff(d.staff ?? d ?? []); }
        if (kpiRes.status === 'fulfilled' && kpiRes.value.ok) setKpis(await kpiRes.value.json());
      } finally { setIsLoading(false); }
    }
    load();
    const interval = setInterval(load, 60_000);
    return () => clearInterval(interval);
  }, [scope]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Manager Dashboard</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
        {[
          { label: 'Revenue Today', value: fmt(kpis?.today_revenue ?? 0), icon: '💰', accent: '#C49A2A' },
          { label: 'Active Orders', value: String(orders.length), icon: '📋', accent: '#F59E0B' },
          { label: 'Staff On Shift', value: String(staff.length), icon: '👥', accent: '#0EA5E9' },
          { label: 'FBR Pending', value: String(kpis?.fbr_pending ?? 0), icon: '🧾', accent: kpis?.fbr_pending > 0 ? '#F59E0B' : '#22C55E' },
        ].map((k) => (
          <div key={k.label} style={{ padding: '14px 16px', borderRadius: 10, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span>{k.icon}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.label}</span>
            </div>
            <span style={{ fontSize: 20, fontWeight: 900, color: k.accent, fontVariantNumeric: 'tabular-nums' }}>{k.value}</span>
          </div>
        ))}
      </div>
      <section>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>Active Orders ({orders.length})</h2>
        {isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>}
        {!isLoading && orders.length === 0 && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No active orders.</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {orders.slice(0, 10).map((order) => (
            <div key={order.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(245,158,11,0.15)', color: '#F59E0B' }}>{order.order_type.replace('_', '-')}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>#{order.order_number}{order.table_name ? ` · ${order.table_name}` : ''}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{order.item_count} items · {relTime(order.created_at)}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#C49A2A', fontVariantNumeric: 'tabular-nums' }}>{fmt(order.total)}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>Staff On Shift ({staff.length})</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {staff.map((s) => (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 20 }}>👤</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{s.full_name}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{s.role} · since {relTime(s.shift_start)}</div>
              </div>
            </div>
          ))}
          {staff.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No staff on shift.</p>}
        </div>
      </section>
    </div>
  );
}
