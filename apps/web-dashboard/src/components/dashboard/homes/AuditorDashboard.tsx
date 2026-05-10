'use client';
/**
 * AuditorDashboard — D-002 (Auditor role)
 *
 * Read-only global view of all transaction logs, audit trails,
 * refund records, discount inspection, staff activity, priority flags.
 */
import React, { useEffect, useState } from 'react';
import { useOutletStore } from '@/store/outletStore';

function fmt(n: number) { return `PKR ${Math.round(n).toLocaleString('en-PK')}`; }
function fmtDate(d: string) { return new Date(d).toLocaleString('en-PK', { dateStyle: 'short', timeStyle: 'short' }); }

interface AuditEvent {
  id: string; event_type: string; actor_name: string; outlet_name: string;
  details: string; created_at: string; severity: 'info' | 'warning' | 'critical';
}

interface DiscountRecord {
  id: string; order_id: string; amount: number; pct: number; given_by: string;
  manager_approved: boolean; outlet_name: string; created_at: string;
}

interface StaffActivity {
  user_id: string; full_name: string; role: string; login_at: string; logout_at: string | null;
  actions_count: number; outlet_name: string;
}

interface PriorityFlag {
  id: string; category: string; description: string; outlet_name: string;
  severity: 'high' | 'medium'; created_at: string;
}

export default function AuditorDashboard({ token }: { token: string }) {
  const { scope } = useOutletStore();
  const [tab, setTab] = useState<'events' | 'discounts' | 'staff' | 'flags'>('events');
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [discounts, setDiscounts] = useState<DiscountRecord[]>([]);
  const [staffActivity, setStaffActivity] = useState<StaffActivity[]>([]);
  const [flags, setFlags] = useState<PriorityFlag[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const outletParam = scope !== 'all' ? `?outlet_id=${scope}` : '';
        const [eRes, dRes, sRes, fRes] = await Promise.allSettled([
          fetch(`/api/audit/events${outletParam}`, { credentials: 'include' }),
          fetch(`/api/audit/discounts${outletParam}`, { credentials: 'include' }),
          fetch(`/api/audit/staff-activity${outletParam}`, { credentials: 'include' }),
          fetch(`/api/audit/priority-flags${outletParam}`, { credentials: 'include' }),
        ]);
        if (eRes.status === 'fulfilled' && eRes.value.ok) { const d = await eRes.value.json(); setEvents(d.events ?? d ?? []); }
        if (dRes.status === 'fulfilled' && dRes.value.ok) { const d = await dRes.value.json(); setDiscounts(d.discounts ?? d ?? []); }
        if (sRes.status === 'fulfilled' && sRes.value.ok) { const d = await sRes.value.json(); setStaffActivity(d.activity ?? d ?? []); }
        if (fRes.status === 'fulfilled' && fRes.value.ok) { const d = await fRes.value.json(); setFlags(d.flags ?? d ?? []); }
      } finally { setIsLoading(false); }
    }
    load();
  }, [scope]);

  const tabs = [
    { key: 'events' as const, label: `Audit Events (${events.length})`, icon: '📋' },
    { key: 'discounts' as const, label: `Discounts (${discounts.length})`, icon: '🏷️' },
    { key: 'staff' as const, label: `Staff Activity (${staffActivity.length})`, icon: '👥' },
    { key: 'flags' as const, label: `Priority Flags (${flags.length})`, icon: '🚩' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Auditor View</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>Read-only global audit & compliance inspection</p>
      </div>

      {/* KPI strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
        {[
          { label: 'Total Events', value: String(events.length), icon: '📋', accent: '#0EA5E9' },
          { label: 'Discounts', value: String(discounts.length), icon: '🏷️', accent: '#A78BFA' },
          { label: 'Staff Sessions', value: String(staffActivity.length), icon: '👥', accent: '#22C55E' },
          { label: 'Priority Flags', value: String(flags.filter((f) => f.severity === 'high').length), icon: '🚩', accent: '#DC2626', alert: flags.some((f) => f.severity === 'high') },
        ].map((k) => (
          <div key={k.label} style={{ padding: '14px 16px', borderRadius: 10, background: 'var(--card)', border: (k as any).alert ? `1px solid ${k.accent}44` : '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span>{k.icon}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.label}</span>
            </div>
            <span style={{ fontSize: 20, fontWeight: 900, color: k.accent, fontVariantNumeric: 'tabular-nums' }}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search events, users, outlets…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--foreground)', fontSize: 14, maxWidth: 400 }}
      />

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              padding: '8px 14px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: tab === t.key ? 'rgba(79,110,247,0.15)' : 'transparent',
              color: tab === t.key ? '#4F6EF7' : 'var(--muted-foreground)',
              fontSize: 13, fontWeight: 700,
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>}

      {tab === 'events' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {events.filter((e) => !search || e.event_type.includes(search) || e.actor_name.includes(search) || e.details.includes(search)).map((e) => (
            <div key={e.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <SeverityDot severity={e.severity} />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', minWidth: 100 }}>{e.event_type}</span>
              <span style={{ flex: 1, fontSize: 13 }}>{e.details}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{e.actor_name}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)', minWidth: 140, textAlign: 'right' }}>{e.outlet_name}</span>
              <span style={{ fontSize: 11, color: 'var(--muted-foreground)', minWidth: 120, textAlign: 'right' }}>{fmtDate(e.created_at)}</span>
            </div>
          ))}
          {events.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No audit events.</p>}
        </div>
      )}

      {tab === 'discounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {discounts.filter((d) => !search || d.given_by.includes(search) || d.order_id.includes(search)).map((d) => (
            <div key={d.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: d.manager_approved ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)', color: d.manager_approved ? '#22C55E' : '#F59E0B' }}>
                {d.manager_approved ? 'Approved' : 'Pending'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Order {d.order_id.slice(-8)}</span>
              <span style={{ fontSize: 13, color: '#C49A2A', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{d.pct}% · {fmt(d.amount)}</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--muted-foreground)' }}>By {d.given_by}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{d.outlet_name}</span>
              <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{fmtDate(d.created_at)}</span>
            </div>
          ))}
          {discounts.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No discount records.</p>}
        </div>
      )}

      {tab === 'staff' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {staffActivity.filter((s) => !search || s.full_name.includes(search) || s.role.includes(search)).map((s) => (
            <div key={s.user_id + s.login_at} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 20 }}>👤</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{s.full_name} <span style={{ color: 'var(--muted-foreground)', fontWeight: 400 }}>({s.role})</span></div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{s.outlet_name}</div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{s.actions_count} actions</span>
              <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{fmtDate(s.login_at)}</span>
              <span style={{ fontSize: 11, color: s.logout_at ? 'var(--muted-foreground)' : '#22C55E', fontWeight: 600 }}>{s.logout_at ? 'Offline' : 'Online'}</span>
            </div>
          ))}
          {staffActivity.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No staff activity.</p>}
        </div>
      )}

      {tab === 'flags' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {flags.filter((f) => !search || f.description.includes(search) || f.category.includes(search)).map((f) => (
            <div key={f.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: `1px solid ${f.severity === 'high' ? 'rgba(220,38,38,0.3)' : 'rgba(245,158,11,0.3)'}`, display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: f.severity === 'high' ? 'rgba(220,38,38,0.15)' : 'rgba(245,158,11,0.15)', color: f.severity === 'high' ? '#DC2626' : '#F59E0B' }}>
                {f.severity.toUpperCase()}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', minWidth: 100 }}>{f.category}</span>
              <span style={{ flex: 1, fontSize: 13 }}>{f.description}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{f.outlet_name}</span>
              <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{fmtDate(f.created_at)}</span>
            </div>
          ))}
          {flags.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No priority flags.</p>}
        </div>
      )}
    </div>
  );
}

function SeverityDot({ severity }: { severity: 'info' | 'warning' | 'critical' }) {
  const colors = { info: '#0EA5E9', warning: '#F59E0B', critical: '#DC2626' };
  return (
    <span style={{ width: 8, height: 8, borderRadius: '50%', background: colors[severity], flexShrink: 0 }} />
  );
}
