'use client';
/**
 * D-005 — Combined-outlets dashboard
 *
 * When "All Outlets" is selected, shows aggregated data across
 * all outlets with per-outlet breakdown and offline period flagging.
 */
import React, { useState, useEffect } from 'react';

interface OutletMetrics {
  id: string;
  name: string;
  revenue_today_pkr: number;
  orders_today: number;
  avg_ticket_pkr: number;
  is_online: boolean;
  last_heartbeat: string | null;
  is_offline_period: boolean;
  offline_since?: string;
}

interface CombinedMetrics {
  total_revenue_pkr: number;
  total_orders: number;
  avg_ticket_pkr: number;
  active_outlets: number;
  offline_outlets: number;
  outlets: OutletMetrics[];
}

export default function CombinedDashboardPage() {
  const [metrics, setMetrics] = useState<CombinedMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'revenue' | 'orders' | 'name'>('revenue');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/v1/dashboard/combined');
        const data = await res.json();
        setMetrics(data);
      } catch (err) {
        console.error('Failed to fetch combined metrics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div style={{ padding: '40px', color: '#888' }}>Loading combined dashboard...</div>;
  if (!metrics) return <div style={{ padding: '40px', color: '#888' }}>No data available.</div>;

  const sortedOutlets = [...metrics.outlets].sort((a, b) => {
    if (sortBy === 'revenue') return b.revenue_today_pkr - a.revenue_today_pkr;
    if (sortBy === 'orders') return b.orders_today - a.orders_today;
    return a.name.localeCompare(b.name);
  });

  return (
    <div style={{ padding: '24px' }}>
      <h1 style={{ color: '#fff', fontSize: '22px', margin: '0 0 20px' }}>
        🌐 All Outlets — Combined View
      </h1>

      {/* Summary Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <MetricBox label="Total Revenue" value={`Rs ${metrics.total_revenue_pkr.toLocaleString()}`} />
        <MetricBox label="Total Orders" value={String(metrics.total_orders)} />
        <MetricBox label="Avg Ticket" value={`Rs ${metrics.avg_ticket_pkr.toLocaleString()}`} />
        <MetricBox
          label="Online / Offline"
          value={`${metrics.active_outlets} / ${metrics.offline_outlets}`}
          color={metrics.offline_outlets > 0 ? '#ef4444' : '#22c55e'}
        />
      </div>

      {/* Offline alert banner */}
      {metrics.offline_outlets > 0 && (
        <div style={{
          background: 'rgba(239,68,68,0.1)', border: '1px solid #ef4444',
          borderRadius: '8px', padding: '12px 16px', marginBottom: '16px',
          color: '#ef4444', fontSize: '13px',
        }}>
          ⚠️ {metrics.offline_outlets} outlet(s) are currently offline. Revenue data may be incomplete for those branches.
        </div>
      )}

      {/* Sort controls */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {(['revenue', 'orders', 'name'] as const).map(s => (
          <button key={s} onClick={() => setSortBy(s)} style={{
            padding: '6px 14px', borderRadius: '6px', border: 'none',
            background: sortBy === s ? '#3b82f6' : '#222', color: sortBy === s ? '#fff' : '#888',
            cursor: 'pointer', fontSize: '12px', textTransform: 'capitalize',
          }}>
            Sort by {s}
          </button>
        ))}
      </div>

      {/* Outlet Breakdown */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {sortedOutlets.map(outlet => (
          <div key={outlet.id} style={{
            display: 'flex', alignItems: 'center', gap: '16px',
            background: '#1a1a2e', borderRadius: '10px', padding: '14px 18px',
            border: outlet.is_offline_period ? '1px solid rgba(239,68,68,0.3)' : '1px solid #2a2a4a',
            opacity: outlet.is_offline_period ? 0.7 : 1,
          }}>
            {/* Status dot */}
            <div style={{
              width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0,
              background: outlet.is_online ? '#22c55e' : '#ef4444',
              boxShadow: outlet.is_online ? '0 0 6px #22c55e' : 'none',
            }} />

            {/* Name */}
            <div style={{ flex: 1 }}>
              <p style={{ color: '#fff', margin: 0, fontWeight: 600, fontSize: '14px' }}>
                {outlet.name}
                {outlet.is_offline_period && (
                  <span style={{ color: '#ef4444', fontSize: '11px', marginLeft: '8px' }}>
                    OFFLINE {outlet.offline_since ? `since ${new Date(outlet.offline_since).toLocaleTimeString()}` : ''}
                  </span>
                )}
              </p>
            </div>

            {/* Metrics */}
            <div style={{ textAlign: 'right', minWidth: '120px' }}>
              <p style={{ color: '#22c55e', margin: 0, fontWeight: 700, fontSize: '16px' }}>
                Rs {outlet.revenue_today_pkr.toLocaleString()}
              </p>
              <p style={{ color: '#888', margin: 0, fontSize: '11px' }}>
                {outlet.orders_today} orders • Avg Rs {outlet.avg_ticket_pkr}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MetricBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      background: '#1a1a2e', borderRadius: '12px', padding: '16px',
      border: '1px solid #2a2a4a',
    }}>
      <p style={{ color: '#888', fontSize: '11px', margin: '0 0 4px', textTransform: 'uppercase' }}>{label}</p>
      <p style={{ color: color ?? '#fff', fontSize: '24px', fontWeight: 700, margin: 0 }}>{value}</p>
    </div>
  );
}
