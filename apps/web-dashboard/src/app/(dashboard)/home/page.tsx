'use client';
/**
 * D-002 — Role-tailored dashboard homes
 *
 * Renders different dashboard home pages based on user role:
 * - Owner: Revenue overview, all outlets, alerts, approvals
 * - Manager: Single outlet metrics, staff, inventory
 * - Brand HQ: Cross-brand comparison, menu versions
 * - Franchisee: Own outlet performance vs brand average
 * - Cashier: Shift summary (limited)
 */
import React, { useState, useEffect } from 'react';

interface DashboardWidget {
  id: string;
  title: string;
  type: 'metric' | 'chart' | 'list' | 'alert';
  span: 1 | 2 | 3; // grid columns
}

const ROLE_DASHBOARDS: Record<string, { title: string; widgets: DashboardWidget[] }> = {
  owner: {
    title: 'Owner Dashboard',
    widgets: [
      { id: 'total-revenue', title: 'Today\'s Revenue', type: 'metric', span: 1 },
      { id: 'total-orders', title: 'Total Orders', type: 'metric', span: 1 },
      { id: 'avg-ticket', title: 'Avg Ticket Size', type: 'metric', span: 1 },
      { id: 'revenue-chart', title: 'Revenue Trend (7 days)', type: 'chart', span: 2 },
      { id: 'top-items', title: 'Top Selling Items', type: 'list', span: 1 },
      { id: 'outlet-status', title: 'Outlet Status', type: 'list', span: 1 },
      { id: 'pending-approvals', title: 'Pending Approvals', type: 'alert', span: 1 },
      { id: 'critical-alerts', title: 'Alerts', type: 'alert', span: 1 },
    ],
  },
  manager: {
    title: 'Manager Dashboard',
    widgets: [
      { id: 'outlet-revenue', title: 'Outlet Revenue Today', type: 'metric', span: 1 },
      { id: 'active-orders', title: 'Active Orders', type: 'metric', span: 1 },
      { id: 'staff-online', title: 'Staff Online', type: 'metric', span: 1 },
      { id: 'hourly-sales', title: 'Hourly Sales', type: 'chart', span: 3 },
      { id: 'staff-performance', title: 'Staff Performance', type: 'list', span: 1 },
      { id: 'inventory-alerts', title: 'Low Stock Items', type: 'alert', span: 1 },
      { id: 'shift-summary', title: 'Current Shift', type: 'list', span: 1 },
    ],
  },
  brand_manager: {
    title: 'Brand HQ Dashboard',
    widgets: [
      { id: 'brand-revenue', title: 'Brand Revenue', type: 'metric', span: 1 },
      { id: 'outlet-count', title: 'Active Outlets', type: 'metric', span: 1 },
      { id: 'menu-version', title: 'Current Menu Version', type: 'metric', span: 1 },
      { id: 'outlet-comparison', title: 'Outlet Comparison', type: 'chart', span: 3 },
      { id: 'menu-push-status', title: 'Menu Push Status', type: 'list', span: 1 },
      { id: 'brand-alerts', title: 'Brand Alerts', type: 'alert', span: 2 },
    ],
  },
  franchisee: {
    title: 'Franchisee Dashboard',
    widgets: [
      { id: 'my-revenue', title: 'My Revenue', type: 'metric', span: 1 },
      { id: 'vs-brand-avg', title: 'vs Brand Average', type: 'metric', span: 1 },
      { id: 'my-orders', title: 'My Orders Today', type: 'metric', span: 1 },
      { id: 'my-trend', title: 'My Revenue Trend', type: 'chart', span: 2 },
      { id: 'my-top-items', title: 'My Top Items', type: 'list', span: 1 },
    ],
  },
};

function MetricCard({ title, value, trend }: { title: string; value: string; trend?: string }) {
  return (
    <div style={{
      background: '#1a1a2e', borderRadius: '12px', padding: '20px',
      border: '1px solid #2a2a4a',
    }}>
      <p style={{ color: '#888', fontSize: '12px', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {title}
      </p>
      <p style={{ color: '#fff', fontSize: '28px', fontWeight: '700', margin: 0 }}>{value}</p>
      {trend && (
        <p style={{ color: trend.startsWith('+') ? '#22c55e' : '#ef4444', fontSize: '13px', margin: '4px 0 0' }}>
          {trend}
        </p>
      )}
    </div>
  );
}

function ChartPlaceholder({ title }: { title: string }) {
  return (
    <div style={{
      background: '#1a1a2e', borderRadius: '12px', padding: '20px',
      border: '1px solid #2a2a4a', minHeight: '200px',
      display: 'flex', flexDirection: 'column',
    }}>
      <p style={{ color: '#888', fontSize: '12px', margin: '0 0 12px', textTransform: 'uppercase' }}>{title}</p>
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '0 8px' }}>
        {[40, 65, 35, 80, 55, 70, 90].map((h, i) => (
          <div key={i} style={{
            flex: 1, height: `${h}%`, borderRadius: '4px 4px 0 0',
            background: `linear-gradient(to top, #3b82f6, #8b5cf6)`, opacity: 0.7 + (i * 0.04),
          }} />
        ))}
      </div>
    </div>
  );
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={{
      background: '#1a1a2e', borderRadius: '12px', padding: '20px',
      border: '1px solid #2a2a4a',
    }}>
      <p style={{ color: '#888', fontSize: '12px', margin: '0 0 12px', textTransform: 'uppercase' }}>{title}</p>
      {items.map((item, i) => (
        <p key={i} style={{ color: '#ccc', fontSize: '13px', margin: '4px 0', padding: '4px 0', borderBottom: '1px solid #222' }}>
          {item}
        </p>
      ))}
    </div>
  );
}

function AlertCard({ title, alerts }: { title: string; alerts: Array<{ text: string; severity: string }> }) {
  return (
    <div style={{
      background: '#1a1a2e', borderRadius: '12px', padding: '20px',
      border: '1px solid #2a2a4a',
    }}>
      <p style={{ color: '#888', fontSize: '12px', margin: '0 0 12px', textTransform: 'uppercase' }}>{title}</p>
      {alerts.map((a, i) => (
        <div key={i} style={{
          padding: '8px 12px', borderRadius: '6px', marginBottom: '6px',
          background: a.severity === 'critical' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
          borderLeft: `3px solid ${a.severity === 'critical' ? '#ef4444' : '#f59e0b'}`,
        }}>
          <p style={{ color: '#fff', fontSize: '13px', margin: 0 }}>{a.text}</p>
        </div>
      ))}
      {alerts.length === 0 && <p style={{ color: '#888', margin: 0 }}>No alerts 👍</p>}
    </div>
  );
}

export default function RoleTailoredDashboard() {
  const [userRole, setUserRole] = useState<string>('owner');
  const [metrics, setMetrics] = useState<Record<string, any>>({});

  useEffect(() => {
    // Fetch user role and dashboard data
    fetch('/api/v1/dashboard/home')
      .then(r => r.json())
      .then(data => {
        setUserRole(data.role ?? 'owner');
        setMetrics(data.metrics ?? {});
      })
      .catch(() => {});
  }, []);

  const config = ROLE_DASHBOARDS[userRole] ?? ROLE_DASHBOARDS['owner']!;

  return (
    <div style={{ padding: '24px' }}>
      <h1 style={{ color: '#fff', fontSize: '24px', margin: '0 0 24px' }}>{config.title}</h1>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '16px',
      }}>
        {config.widgets.map(widget => (
          <div key={widget.id} style={{ gridColumn: `span ${widget.span}` }}>
            {widget.type === 'metric' && (
              <MetricCard title={widget.title}
                value={metrics[widget.id]?.value ?? '—'}
                trend={metrics[widget.id]?.trend} />
            )}
            {widget.type === 'chart' && <ChartPlaceholder title={widget.title} />}
            {widget.type === 'list' && (
              <ListCard title={widget.title}
                items={metrics[widget.id]?.items ?? ['No data yet']} />
            )}
            {widget.type === 'alert' && (
              <AlertCard title={widget.title}
                alerts={metrics[widget.id]?.alerts ?? []} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
