'use client';
/**
 * BrandHQDashboard — D-002 (Brand HQ / Franchisee role)
 * Aggregate revenue per franchisee, royalty, compliance flags, menu push status.
 */
import React, { useEffect, useState } from 'react';

function fmt(n: number) { return `PKR ${Math.round(n).toLocaleString('en-PK')}`; }

interface FranchiseeRow {
  id: string; name: string; outlet_count: number;
  this_month_revenue: number; royalty_earned: number;
  compliance_flags: number; menu_version_behind: boolean;
}

export default function BrandHQDashboard({ token }: { token: string }) {
  const [franchisees, setFranchisees] = useState<FranchiseeRow[]>([]);
  const [summary, setSummary] = useState<{ total_royalty: number; total_revenue: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const res = await fetch('/api/brands/hq-summary', { credentials: 'include' });
        if (res.ok) { const data = await res.json(); setFranchisees(data.franchisees ?? []); setSummary(data.summary ?? null); }
      } finally { setIsLoading(false); }
    }
    load();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Brand HQ Dashboard</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>Franchise network overview</p>
        </div>
        <a href="/brands" style={{ padding: '8px 16px', borderRadius: 8, background: '#1F7A4D', color: '#fff', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
          🍽️ Menu Manager
        </a>
      </div>
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
          <div style={{ padding: '16px 18px', borderRadius: 12, background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Total Network Revenue</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#C49A2A', fontVariantNumeric: 'tabular-nums' }}>{fmt(summary.total_revenue)}</div>
          </div>
          <div style={{ padding: '16px 18px', borderRadius: 12, background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Royalty Earned (Month)</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#22C55E', fontVariantNumeric: 'tabular-nums' }}>{fmt(summary.total_royalty)}</div>
          </div>
        </div>
      )}
      <section>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>Franchisees</h2>
        {isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {franchisees.map((f) => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', borderRadius: 10, background: 'var(--card)', border: f.compliance_flags > 0 ? '1px solid rgba(220,38,38,0.3)' : '1px solid var(--border)' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{f.name}</div>
                <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
                  {f.outlet_count} outlet{f.outlet_count !== 1 ? 's' : ''}
                  {f.menu_version_behind && <span style={{ marginLeft: 8, color: '#F59E0B', fontWeight: 600 }}>⚠ Menu update pending</span>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#C49A2A', fontVariantNumeric: 'tabular-nums' }}>{fmt(f.this_month_revenue)}</div>
                <div style={{ fontSize: 11, color: '#22C55E' }}>Royalty: {fmt(f.royalty_earned)}</div>
              </div>
              {f.compliance_flags > 0 && (
                <span style={{ padding: '3px 8px', borderRadius: 8, background: 'rgba(220,38,38,0.12)', color: '#DC2626', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                  {f.compliance_flags} flag{f.compliance_flags !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          ))}
          {franchisees.length === 0 && !isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No franchisees found.</p>}
        </div>
      </section>
    </div>
  );
}
