'use client';
/**
 * AccountantDashboard — D-002 (Accountant role)
 * Financial widgets only — no operational data.
 */
import React, { useEffect, useState } from 'react';
import { useOutletStore } from '@/store/outletStore';

function fmt(n: number) { return `PKR ${Math.round(n).toLocaleString('en-PK')}`; }

interface FinancialSummary {
  total_revenue: number; total_cash: number; total_card: number; total_wallet: number;
  pending_deposits: number; vendor_payments_due: number; fbr_success_rate: number; expense_total: number;
}

export default function AccountantDashboard({ token }: { token: string }) {
  const { scope } = useOutletStore();
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const outletParam = scope !== 'all' ? `?outlet_id=${scope}` : '';
        const res = await fetch(`/api/reports/financial-summary${outletParam}`, { credentials: 'include' });
        if (res.ok) setSummary(await res.json());
      } finally { setIsLoading(false); }
    }
    load();
  }, [scope]);

  const s = summary;
  const kpis = [
    { label: 'Total Revenue', value: fmt(s?.total_revenue ?? 0), icon: '💰', accent: '#C49A2A' },
    { label: 'Cash Collected', value: fmt(s?.total_cash ?? 0), icon: '💵', accent: '#22C55E' },
    { label: 'Card Collected', value: fmt(s?.total_card ?? 0), icon: '💳', accent: '#0EA5E9' },
    { label: 'Wallet Collected', value: fmt(s?.total_wallet ?? 0), icon: '📱', accent: '#A78BFA' },
    { label: 'Pending Deposits', value: fmt(s?.pending_deposits ?? 0), icon: '🏦', accent: (s?.pending_deposits ?? 0) > 0 ? '#F59E0B' : '#22C55E', alert: (s?.pending_deposits ?? 0) > 0 },
    { label: 'Vendor Payments Due', value: fmt(s?.vendor_payments_due ?? 0), icon: '📤', accent: (s?.vendor_payments_due ?? 0) > 0 ? '#DC2626' : '#22C55E', alert: (s?.vendor_payments_due ?? 0) > 0 },
    { label: 'FBR Success Rate', value: `${(s?.fbr_success_rate ?? 100).toFixed(1)}%`, icon: '🧾', accent: (s?.fbr_success_rate ?? 100) < 95 ? '#DC2626' : '#22C55E', alert: (s?.fbr_success_rate ?? 100) < 95 },
    { label: 'Total Expenses', value: fmt(s?.expense_total ?? 0), icon: '📊', accent: '#8891AA' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Financial Overview</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>Accountant view — operational data hidden</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
        {kpis.map((k) => (
          <div key={k.label} style={{ padding: '16px 18px', borderRadius: 12, background: 'var(--card)', border: (k as any).alert ? `1px solid ${k.accent}44` : '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span>{k.icon}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.label}</span>
            </div>
            <span style={{ fontSize: 22, fontWeight: 900, color: k.accent, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{isLoading ? '…' : k.value}</span>
          </div>
        ))}
      </div>
      <div style={{ padding: '16px 20px', borderRadius: 10, background: 'rgba(196,154,42,0.08)', border: '1px solid rgba(196,154,42,0.2)', fontSize: 13, color: 'var(--muted-foreground)' }}>
        💡 Use the <strong>Reports</strong> section for detailed breakdowns, CSV exports, and FBR compliance reports.
      </div>
    </div>
  );
}
