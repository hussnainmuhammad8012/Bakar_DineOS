'use client';
/**
 * RefundApprovalQueue — Web Dashboard §4.2
 *
 * Manager panel to review and approve refunds exceeding cashier authority.
 * Read-only for accountants, actionable for managers.
 */
import React, { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';

function fmt(n: number) { return `PKR ${Math.round(n).toLocaleString('en-PK')}`; }

interface RefundRequest {
  id: string;
  order_id: string;
  order_number: string;
  amount: number;
  reason: string;
  requested_by: string;
  cashier_name: string;
  outlet_name: string;
  created_at: string;
  status: 'pending' | 'approved' | 'rejected';
  cross_tender: boolean;
}

export default function RefundApprovalQueue() {
  const { user } = useAuthStore();
  const roleKeys = user?.role_keys ?? [];
  const canApprove = roleKeys.includes('owner') || roleKeys.includes('admin') || roleKeys.includes('outlet_manager') || roleKeys.includes('manager');

  const [requests, setRequests] = useState<RefundRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const res = await fetch('/api/manager/refund-queue', { credentials: 'include' });
        if (res.ok) { const d = await res.json(); setRequests(d.requests ?? d ?? []); }
      } finally { setIsLoading(false); }
    }
    load();
  }, []);

  async function handleAction(id: string, action: 'approve' | 'reject') {
    try {
      const res = await fetch(`/api/manager/refund-queue/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
        credentials: 'include',
      });
      if (res.ok) {
        setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: action === 'approve' ? 'approved' : 'rejected' } : r));
      }
    } catch (err) {
      console.error('Refund action failed:', err);
    }
  }

  const filtered = requests.filter((r) => filter === 'all' || r.status === filter);
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Refund Approval Queue</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
            {pendingCount} pending refund{pendingCount !== 1 ? 's' : ''} awaiting review
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: filter === f ? 'rgba(79,110,247,0.15)' : 'var(--card)',
                color: filter === f ? '#4F6EF7' : 'var(--muted-foreground)',
                fontSize: 12, fontWeight: 700, textTransform: 'capitalize',
                outline: `1px solid ${filter === f ? 'rgba(79,110,247,0.3)' : 'var(--border)'}`,
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((r) => (
          <div
            key={r.id}
            style={{
              padding: '12px 16px', borderRadius: 10, background: 'var(--card)',
              border: r.cross_tender ? '1px solid rgba(220,38,38,0.3)' : '1px solid var(--border)',
              display: 'flex', flexDirection: 'column', gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                background: r.status === 'pending' ? 'rgba(245,158,11,0.15)' : r.status === 'approved' ? 'rgba(34,197,94,0.15)' : 'rgba(220,38,38,0.15)',
                color: r.status === 'pending' ? '#F59E0B' : r.status === 'approved' ? '#22C55E' : '#DC2626',
              }}>
                {r.status.toUpperCase()}
              </span>
              {r.cross_tender && (
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(220,38,38,0.15)', color: '#DC2626' }}>
                  CROSS-TENDER
                </span>
              )}
              <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>Order #{r.order_number}</span>
              <span style={{ fontSize: 16, fontWeight: 900, color: '#C49A2A', fontVariantNumeric: 'tabular-nums' }}>{fmt(r.amount)}</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--foreground)' }}>{r.reason}</div>
            <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--muted-foreground)' }}>
              <span>Requested by: {r.cashier_name}</span>
              <span>Outlet: {r.outlet_name}</span>
              <span>{new Date(r.created_at).toLocaleString('en-PK', { dateStyle: 'short', timeStyle: 'short' })}</span>
            </div>
            {r.status === 'pending' && canApprove && (
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  onClick={() => handleAction(r.id, 'approve')}
                  style={{
                    padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    background: '#1F7A4D', color: '#fff', fontSize: 12, fontWeight: 700,
                  }}
                >
                  Approve
                </button>
                <button
                  onClick={() => handleAction(r.id, 'reject')}
                  style={{
                    padding: '6px 14px', borderRadius: 8, border: '1px solid var(--border)', cursor: 'pointer',
                    background: 'var(--card)', color: 'var(--muted-foreground)', fontSize: 12, fontWeight: 700,
                  }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && !isLoading && (
          <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No refund requests.</p>
        )}
      </div>
    </div>
  );
}
