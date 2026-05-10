'use client';
/**
 * StoreKeeperDashboard — D-002 (Store Keeper / Inventory role)
 *
 * Raw material list, GRN entry, stock counts, wastage logging,
 * supplier management, low stock alerts, expiry tracker.
 */
import React, { useEffect, useState } from 'react';
import { useOutletStore } from '@/store/outletStore';

function fmt(n: number) { return n.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
function fmtDate(d: string) { return new Date(d).toLocaleDateString('en-PK', { dateStyle: 'short' }); }

interface InventoryItem {
  id: string; name: string; category: string; current_stock: number; unit: string;
  reorder_level: number; wavg_cost: number; expiry_date?: string | null;
}

interface Supplier {
  id: string; name: string; contact_person: string; phone: string; lead_time_days: number; credit_terms: string;
}

interface LowStockAlert {
  id: string; item_name: string; current: number; reorder_level: number; unit: string; suggested_qty: number;
}

interface GRNRecord {
  id: string; item_name: string; received_qty: number; unit_cost: number; received_at: string; notes: string;
}

export default function StoreKeeperDashboard({ token }: { token: string }) {
  const { scope } = useOutletStore();
  const [tab, setTab] = useState<'inventory' | 'suppliers' | 'alerts' | 'grn' | 'expiry'>('inventory');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [alerts, setAlerts] = useState<LowStockAlert[]>([]);
  const [grns, setGrns] = useState<GRNRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const outletParam = scope !== 'all' ? `?outlet_id=${scope}` : '';
        const [iRes, sRes, aRes, gRes] = await Promise.allSettled([
          fetch(`/api/inventory/items${outletParam}`, { credentials: 'include' }),
          fetch(`/api/inventory/vendors${outletParam}`, { credentials: 'include' }),
          fetch(`/api/inventory/low-stock${outletParam}`, { credentials: 'include' }),
          fetch(`/api/inventory/grn${outletParam}`, { credentials: 'include' }),
        ]);
        if (iRes.status === 'fulfilled' && iRes.value.ok) { const d = await iRes.value.json(); setItems(d.items ?? d ?? []); }
        if (sRes.status === 'fulfilled' && sRes.value.ok) { const d = await sRes.value.json(); setSuppliers(d.vendors ?? d ?? []); }
        if (aRes.status === 'fulfilled' && aRes.value.ok) { const d = await aRes.value.json(); setAlerts(d.alerts ?? d ?? []); }
        if (gRes.status === 'fulfilled' && gRes.value.ok) { const d = await gRes.value.json(); setGrns(d.grns ?? d ?? []); }
      } finally { setIsLoading(false); }
    }
    load();
  }, [scope]);

  const tabs = [
    { key: 'inventory' as const, label: `Inventory (${items.length})`, icon: '📦' },
    { key: 'suppliers' as const, label: `Suppliers (${suppliers.length})`, icon: '🏭' },
    { key: 'alerts' as const, label: `Alerts (${alerts.length})`, icon: '⚠️' },
    { key: 'grn' as const, label: `GRN Records (${grns.length})`, icon: '📋' },
    { key: 'expiry' as const, label: 'Expiry Tracker', icon: '📅' },
  ];

  const expiringItems = items.filter((i) => i.expiry_date && new Date(i.expiry_date).getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Store Keeper</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>Inventory management & stock control</p>
      </div>

      {/* KPI strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
        {[
          { label: 'Total Items', value: String(items.length), icon: '📦', accent: '#0EA5E9' },
          { label: 'Low Stock', value: String(alerts.length), icon: '⚠️', accent: alerts.length > 0 ? '#DC2626' : '#22C55E', alert: alerts.length > 0 },
          { label: 'Expiring (7d)', value: String(expiringItems.length), icon: '📅', accent: expiringItems.length > 0 ? '#F59E0B' : '#22C55E', alert: expiringItems.length > 0 },
          { label: 'Suppliers', value: String(suppliers.length), icon: '🏭', accent: '#A78BFA' },
          { label: 'GRNs Today', value: String(grns.filter((g) => new Date(g.received_at).toDateString() === new Date().toDateString()).length), icon: '📋', accent: '#22C55E' },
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

      <input
        type="text"
        placeholder="Search items, suppliers, SKUs…"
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
              background: tab === t.key ? 'rgba(31,122,77,0.15)' : 'transparent',
              color: tab === t.key ? '#1F7A4D' : 'var(--muted-foreground)',
              fontSize: 13, fontWeight: 700,
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>}

      {tab === 'inventory' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.filter((i) => !search || i.name.toLowerCase().includes(search.toLowerCase()) || i.category.toLowerCase().includes(search.toLowerCase())).map((i) => (
            <div key={i.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: i.current_stock <= i.reorder_level ? '1px solid rgba(220,38,38,0.3)' : '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(14,165,233,0.15)', color: '#0EA5E9' }}>{i.category}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{i.name}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Stock: <strong style={{ color: i.current_stock <= i.reorder_level ? '#DC2626' : 'var(--foreground)' }}>{fmt(i.current_stock)} {i.unit}</strong></span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Reorder: {fmt(i.reorder_level)}</span>
              <span style={{ fontSize: 12, color: '#C49A2A', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>PKR {fmt(i.wavg_cost)}/{i.unit}</span>
            </div>
          ))}
          {items.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No inventory items.</p>}
        </div>
      )}

      {tab === 'suppliers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {suppliers.filter((s) => !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.contact_person.toLowerCase().includes(search.toLowerCase())).map((s) => (
            <div key={s.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 20 }}>🏭</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{s.name}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{s.contact_person} · {s.phone}</div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Lead: {s.lead_time_days}d</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{s.credit_terms}</span>
            </div>
          ))}
          {suppliers.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No suppliers.</p>}
        </div>
      )}

      {tab === 'alerts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {alerts.map((a) => (
            <div key={a.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(220,38,38,0.15)', color: '#DC2626' }}>LOW</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{a.item_name}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Current: <strong style={{ color: '#DC2626' }}>{fmt(a.current)} {a.unit}</strong></span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Reorder: {fmt(a.reorder_level)}</span>
              <span style={{ fontSize: 12, color: '#0EA5E9', fontWeight: 600 }}>Suggest: +{fmt(a.suggested_qty)} {a.unit}</span>
            </div>
          ))}
          {alerts.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No low stock alerts.</p>}
        </div>
      )}

      {tab === 'grn' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {grns.filter((g) => !search || g.item_name.toLowerCase().includes(search.toLowerCase())).map((g) => (
            <div key={g.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(34,197,94,0.15)', color: '#22C55E' }}>GRN</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{g.item_name}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Qty: {fmt(g.received_qty)}</span>
              <span style={{ fontSize: 12, color: '#C49A2A', fontWeight: 600 }}>PKR {fmt(g.unit_cost)}</span>
              <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{fmtDate(g.received_at)}</span>
            </div>
          ))}
          {grns.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No GRN records.</p>}
        </div>
      )}

      {tab === 'expiry' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {expiringItems.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No items expiring within 7 days.</p>}
          {expiringItems.map((i) => (
            <div key={i.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(245,158,11,0.15)', color: '#F59E0B' }}>EXP</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{i.name}</span>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>Stock: {fmt(i.current_stock)} {i.unit}</span>
              <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 700 }}>Expires: {i.expiry_date ? fmtDate(i.expiry_date) : 'N/A'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
