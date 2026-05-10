/**
 * ManagerSnapshotScreen — POS-002
 *
 * Live manager dashboard showing:
 *   1. Shift summary KPIs (revenue, orders, avg ticket)
 *   2. Active open orders list
 *   3. Void/refund requests queue
 *   4. Quick actions: close shift, refresh
 *
 * Polls every 60s for live updates.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import OfflineBanner from '../components/OfflineBanner.tsx';
import { useToast } from '../hooks/useToast.ts';

// ── Stub types (replace with IPC contract types when available) ───────────────
interface ShiftSummary {
  business_day_id: string;
  opened_at: string;
  total_revenue: number;
  order_count: number;
  avg_ticket: number;
  total_discounts: number;
  total_voids: number;
  cash_balance: number;
  top_items: Array<{ name: string; qty: number; revenue: number }>;
}

interface ActiveOrder {
  id: string;
  order_number?: string;
  order_type: string;
  table_name?: string;
  waiter_name?: string;
  item_count: number;
  total: number;
  status: 'open' | 'bill_printed' | 'paid';
  created_at: string;
}

interface VoidRequest {
  id: string;
  order_id: string;
  order_number?: string;
  reason: string;
  requested_by: string;
  amount: number;
  created_at: string;
}

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

function relativeTime(dateStr: string) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (diff < 1) return 'just now';
  if (diff < 60) return `${diff}m ago`;
  const h = Math.floor(diff / 60);
  return `${h}h ${diff % 60}m ago`;
}

// ── ManagerSnapshotScreen ─────────────────────────────────────────────────────
export default function ManagerSnapshotScreen() {
  const { setOverlay } = useUIStore();
  const { user, logout } = useAuthStore();
  const { toast } = useToast();

  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
  const [voidQueue, setVoidQueue] = useState<VoidRequest[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'voids'>('overview');

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [snap, orders, voids] = await Promise.allSettled([
        window.pos.invoke('pos:manager:shift_snapshot', {}),
        window.pos.invoke('pos:manager:active_orders', {}),
        window.pos.invoke('pos:manager:void_queue', {}),
      ]);

      if (snap.status === 'fulfilled') setSummary(snap.value as ShiftSummary);
      if (orders.status === 'fulfilled') setActiveOrders((orders.value as any[]) ?? []);
      if (voids.status === 'fulfilled') setVoidQueue((voids.value as any[]) ?? []);

      setLastRefresh(new Date());
    } catch (err: any) {
      toast(`Refresh failed: ${err.message}`, 'warning');
    } finally {
      setIsRefreshing(false);
    }
  }, [toast]);

  // Initial load + 60s poll
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  async function handleVoidApprove(voidReq: VoidRequest) {
    try {
      await window.pos.invoke('pos:order:approve_void', { void_request_id: voidReq.id });
      setVoidQueue((q) => q.filter((v) => v.id !== voidReq.id));
      toast(`Void approved for order ${voidReq.order_number ?? voidReq.order_id.slice(-6)}`, 'success');
    } catch (err: any) {
      toast(`Void approval failed: ${err.message}`, 'error');
    }
  }

  async function handleVoidReject(voidReq: VoidRequest) {
    try {
      await window.pos.invoke('pos:order:reject_void', { void_request_id: voidReq.id });
      setVoidQueue((q) => q.filter((v) => v.id !== voidReq.id));
      toast(`Void rejected for order ${voidReq.order_number ?? voidReq.order_id.slice(-6)}`, 'info');
    } catch (err: any) {
      toast(`Void rejection failed: ${err.message}`, 'error');
    }
  }

  const displayName = user ? (user.display_name ?? user.full_name.split(' ')[0]) : 'Manager';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--c-bg, #0F1117)', fontFamily: 'var(--font-sans)' }}>
      <OfflineBanner />

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '0 20px',
          height: 56,
          background: 'var(--c-surface, #1A1D27)',
          borderBottom: '1px solid var(--c-border, #2E3347)',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 'var(--fs-md, 17px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)' }}>
          📊 Manager Dashboard
        </span>
        <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)' }}>
          — {displayName}
        </span>

        {/* Tab strip */}
        <div style={{ display: 'flex', gap: 4, marginLeft: 16 }}>
          {(['overview', 'orders', 'voids'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '5px 14px', minHeight: 32, borderRadius: 'var(--radius-pill, 999px)',
                border: activeTab === tab ? '1px solid var(--c-action-money, #C49A2A)' : '1px solid var(--c-border, #2E3347)',
                background: activeTab === tab ? 'rgba(196,154,42,0.12)' : 'transparent',
                color: activeTab === tab ? 'var(--c-action-money, #C49A2A)' : 'var(--c-text-secondary, #C5CAD8)',
                fontSize: 'var(--fs-sm, 13px)', fontWeight: activeTab === tab ? 700 : 500,
                cursor: 'pointer', textTransform: 'capitalize', position: 'relative',
              }}
            >
              {tab}
              {tab === 'voids' && voidQueue.length > 0 && (
                <span style={{ position: 'absolute', top: -4, right: -4, background: 'var(--c-status-error, #DC2626)', color: '#fff', borderRadius: 10, fontSize: 9, fontWeight: 900, padding: '1px 5px', lineHeight: 1.4 }}>
                  {voidQueue.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {lastRefresh && (
            <span style={{ fontSize: 11, color: 'var(--c-text-disabled, #5A6175)' }}>
              Updated {relativeTime(lastRefresh.toISOString())}
            </span>
          )}
          <button
            onClick={fetchData}
            disabled={isRefreshing}
            style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--c-surface-2, #22263A)', border: '1px solid var(--c-border, #2E3347)', color: 'var(--c-text-secondary)', fontSize: 13, cursor: isRefreshing ? 'not-allowed' : 'pointer', opacity: isRefreshing ? 0.5 : 1 }}
          >
            {isRefreshing ? '⟳' : '↻'} Refresh
          </button>
          <button
            onClick={() => setOverlay('cash_management')}
            style={{ padding: '6px 14px', borderRadius: 8, background: 'var(--c-action-primary, #4f6ef7)', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            💵 Cash Mgmt
          </button>
          <button
            onClick={() => setOverlay('eod_report')}
            style={{ padding: '6px 14px', borderRadius: 8, background: 'var(--c-status-reserved, #1A73E8)', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            📊 EOD / Z-Report
          </button>
          <button
            onClick={() => setOverlay('shift_close')}
            style={{ padding: '6px 14px', borderRadius: 8, background: 'var(--c-action-destructive, #B91C1C)', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            🔐 Close Shift
          </button>
        </div>
      </div>

      {/* ── Body ────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
        {activeTab === 'overview' && (
          <OverviewTab summary={summary} activeOrders={activeOrders} />
        )}
        {activeTab === 'orders' && (
          <OrdersTab orders={activeOrders} onOpenOrder={(orderId) => {
            toast(`Opening order ${orderId.slice(-6)}`, 'info');
            setOverlay('main_order');
          }} />
        )}
        {activeTab === 'voids' && (
          <VoidsTab
            voids={voidQueue}
            onApprove={handleVoidApprove}
            onReject={handleVoidReject}
          />
        )}
      </div>

      {/* ── Bottom navigation ────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 8, padding: '8px 20px', background: 'var(--c-surface, #1A1D27)', borderTop: '1px solid var(--c-border, #2E3347)', flexShrink: 0 }}>
        <NavBtn label="🖥️ Counter" onClick={() => setOverlay('main_order')} />
        <NavBtn label="🍽️ Floor" onClick={() => setOverlay('waiter_floor' as any)} />
        <NavBtn label="📋 Hold Orders" onClick={() => setOverlay('hold_orders')} />
        <NavBtn label="🔍 Bill Inquiry" onClick={() => setOverlay('bill_inquiry')} />
        <button
          onClick={() => { logout(); setOverlay('login'); }}
          style={{ marginLeft: 'auto', padding: '8px 16px', borderRadius: 8, background: 'none', border: '1px solid var(--c-border, #2E3347)', color: 'var(--c-text-muted, #8891AA)', fontSize: 13, cursor: 'pointer' }}
        >
          ← Log out
        </button>
      </div>
    </div>
  );
}

// ── OverviewTab ───────────────────────────────────────────────────────────────
function OverviewTab({ summary, activeOrders }: { summary: ShiftSummary | null; activeOrders: ActiveOrder[] }) {
  if (!summary) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: 'var(--c-text-muted, #8891AA)', gap: 12 }}>
        <span style={{ fontSize: 40 }}>📊</span>
        <span>Loading shift data…</span>
      </div>
    );
  }

  const openedAt = new Date(summary.opened_at);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Shift opened time */}
      <div style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)' }}>
        Shift opened {openedAt.toLocaleDateString()} at {openedAt.toLocaleTimeString()} · {relativeTime(summary.opened_at)}
      </div>

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
        <KpiCard label="Total Revenue" value={fmt(summary.total_revenue)} accent="var(--c-action-money, #C49A2A)" icon="💰" />
        <KpiCard label="Orders" value={String(summary.order_count)} accent="var(--c-status-open, #22C55E)" icon="📋" />
        <KpiCard label="Avg Ticket" value={fmt(summary.avg_ticket)} accent="var(--c-status-print, #0EA5E9)" icon="🎟️" />
        <KpiCard label="Cash Balance" value={fmt(summary.cash_balance)} accent="var(--c-action-money, #C49A2A)" icon="💵" />
        <KpiCard label="Total Discounts" value={fmt(summary.total_discounts)} accent="var(--c-status-busy, #F59E0B)" icon="🏷️" />
        <KpiCard label="Voided Amount" value={fmt(summary.total_voids)} accent="var(--c-status-error, #DC2626)" icon="🚫" />
        <KpiCard label="Active Orders" value={String(activeOrders.length)} accent="var(--c-status-busy, #F59E0B)" icon="🕐" />
      </div>

      {/* Top items */}
      {summary.top_items.length > 0 && (
        <div>
          <h3 style={{ fontSize: 'var(--fs-base, 15px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)', margin: '0 0 10px' }}>
            Top Selling Items
          </h3>
          <div style={{ background: 'var(--c-surface, #1A1D27)', border: '1px solid var(--c-border, #2E3347)', borderRadius: 'var(--radius-md, 12px)', overflow: 'hidden' }}>
            {summary.top_items.map((item, i) => (
              <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderBottom: i < summary.top_items.length - 1 ? '1px solid var(--c-divider, rgba(255,255,255,0.05))' : 'none' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--c-surface-2, #22263A)', color: 'var(--c-text-muted, #8891AA)', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {i + 1}
                </span>
                <span style={{ flex: 1, fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-primary, #F0F2F8)' }}>{item.name}</span>
                <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)' }}>×{item.qty}</span>
                <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 700, color: 'var(--c-action-money, #C49A2A)', fontVariantNumeric: 'tabular-nums' }}>{fmt(item.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── OrdersTab ─────────────────────────────────────────────────────────────────
function OrdersTab({ orders, onOpenOrder }: { orders: ActiveOrder[]; onOpenOrder: (id: string) => void }) {
  if (orders.length === 0) {
    return <EmptyState icon="📋" message="No active orders" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)', marginBottom: 4 }}>
        {orders.length} active order{orders.length !== 1 ? 's' : ''}
      </span>
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} onOpen={() => onOpenOrder(order.id)} />
      ))}
    </div>
  );
}

function OrderRow({ order, onOpen }: { order: ActiveOrder; onOpen: () => void }) {
  const typeColors: Record<string, string> = {
    dine_in: '#22C55E', takeaway: '#F59E0B', delivery: '#0EA5E9',
  };
  const typeColor = typeColors[order.order_type] ?? '#8891AA';

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
        background: 'var(--c-surface, #1A1D27)', border: '1px solid var(--c-border, #2E3347)',
        borderRadius: 'var(--radius-md, 12px)',
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 12, background: `${typeColor}22`, color: typeColor, flexShrink: 0 }}>
        {order.order_type.replace('_', '-')}
      </span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: 'var(--c-text-primary, #F0F2F8)' }}>
          Order {order.order_number ?? order.id.slice(-6)}
          {order.table_name && ` · ${order.table_name}`}
          {order.waiter_name && <span style={{ color: 'var(--c-text-muted, #8891AA)', fontWeight: 400 }}> — {order.waiter_name}</span>}
        </div>
        <div style={{ fontSize: 11, color: 'var(--c-text-disabled, #5A6175)', marginTop: 2 }}>
          {order.item_count} item{order.item_count !== 1 ? 's' : ''} · {relativeTime(order.created_at)}
        </div>
      </div>
      <span style={{ fontSize: 'var(--fs-md, 17px)', fontWeight: 700, color: 'var(--c-action-money, #C49A2A)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
        {fmt(order.total)}
      </span>
      <button
        onClick={onOpen}
        style={{ padding: '6px 14px', borderRadius: 8, background: 'var(--c-surface-2, #22263A)', border: '1px solid var(--c-border, #2E3347)', color: 'var(--c-text-secondary)', fontSize: 13, cursor: 'pointer', flexShrink: 0 }}
      >
        Open →
      </button>
    </div>
  );
}

// ── VoidsTab ──────────────────────────────────────────────────────────────────
function VoidsTab({ voids, onApprove, onReject }: {
  voids: VoidRequest[];
  onApprove: (v: VoidRequest) => void;
  onReject: (v: VoidRequest) => void;
}) {
  if (voids.length === 0) {
    return <EmptyState icon="✅" message="No pending void requests" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-status-error, #DC2626)', fontWeight: 600, marginBottom: 4 }}>
        {voids.length} pending void request{voids.length !== 1 ? 's' : ''}
      </span>
      {voids.map((v) => (
        <VoidRow key={v.id} req={v} onApprove={() => onApprove(v)} onReject={() => onReject(v)} />
      ))}
    </div>
  );
}

function VoidRow({ req, onApprove, onReject }: { req: VoidRequest; onApprove: () => void; onReject: () => void }) {
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
        background: 'var(--c-surface, #1A1D27)',
        border: '1px solid var(--c-status-error-bg, rgba(220,38,38,0.3))',
        borderRadius: 'var(--radius-md, 12px)',
      }}
    >
      <span style={{ fontSize: 20 }}>🚫</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: 'var(--c-text-primary, #F0F2F8)' }}>
          Order {req.order_number ?? req.order_id.slice(-6)} — Void Request
        </div>
        <div style={{ fontSize: 11, color: 'var(--c-text-muted, #8891AA)', marginTop: 2 }}>
          By {req.requested_by} · {relativeTime(req.created_at)}
        </div>
        <div style={{ fontSize: 'var(--fs-xs, 11px)', color: 'var(--c-text-secondary, #C5CAD8)', marginTop: 4, fontStyle: 'italic' }}>
          "{req.reason}"
        </div>
      </div>
      <span style={{ fontSize: 'var(--fs-md, 17px)', fontWeight: 700, color: 'var(--c-status-error, #DC2626)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
        {fmt(req.amount)}
      </span>
      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
        <button
          onClick={onReject}
          style={{ padding: '7px 14px', borderRadius: 8, background: 'var(--c-surface-2, #22263A)', border: '1px solid var(--c-border, #2E3347)', color: 'var(--c-text-secondary)', fontSize: 13, cursor: 'pointer', fontWeight: 600 }}
        >
          Reject
        </button>
        <button
          onClick={onApprove}
          style={{ padding: '7px 16px', borderRadius: 8, background: 'var(--c-action-primary, #1F7A4D)', border: 'none', color: '#fff', fontSize: 13, cursor: 'pointer', fontWeight: 700 }}
        >
          ✓ Approve
        </button>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function KpiCard({ label, value, accent, icon }: { label: string; value: string; accent: string; icon: string }) {
  return (
    <div
      style={{
        padding: '16px 18px', borderRadius: 'var(--radius-md, 12px)',
        background: 'var(--c-surface, #1A1D27)', border: '1px solid var(--c-border, #2E3347)',
        display: 'flex', flexDirection: 'column', gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>{icon}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--c-text-disabled, #5A6175)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {label}
        </span>
      </div>
      <span style={{ fontSize: 'var(--fs-xl, 24px)', fontWeight: 900, color: accent, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
        {value}
      </span>
    </div>
  );
}

function NavBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 14px', borderRadius: 8,
        background: 'var(--c-surface-2, #22263A)', border: '1px solid var(--c-border, #2E3347)',
        color: 'var(--c-text-secondary, #C5CAD8)', fontSize: 13, cursor: 'pointer',
        transition: 'background var(--motion-fast, 100ms)',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--c-surface-3, #2A2F45)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--c-surface-2, #22263A)')}
    >
      {label}
    </button>
  );
}

function EmptyState({ icon, message }: { icon: string; message: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 64, color: 'var(--c-text-muted, #8891AA)', gap: 12 }}>
      <span style={{ fontSize: 48 }}>{icon}</span>
      <span style={{ fontSize: 'var(--fs-base, 15px)' }}>{message}</span>
    </div>
  );
}
