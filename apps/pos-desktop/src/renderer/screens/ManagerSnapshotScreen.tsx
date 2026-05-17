import React, { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import OfflineBanner from '../components/OfflineBanner.tsx';
import { useToast } from '../hooks/useToast.ts';
import { 
  BarChart3, RefreshCw, Banknote, FileText, Lock, 
  Monitor, LayoutDashboard, PauseCircle, Search, LogOut,
  ShoppingBag, Ticket, Tag, Ban, Clock, XCircle, CheckCircle2,
  ChevronRight
} from 'lucide-react';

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
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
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
    <div className="app-root" style={{ background: 'var(--c-bg)' }}>
      <OfflineBanner />

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="header-bar" style={{ padding: '0 var(--space-4)', gap: 'var(--space-3)' }}>
        <div className="header-brand">
          <BarChart3 size={20} className="text-secondary" />
          Manager Dashboard
        </div>
        <span style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', marginRight: 'var(--space-4)' }}>
          — {displayName}
        </span>

        {/* Tab strip */}
        <div className="category-tabs" style={{ flex: 1, borderBottom: 'none', padding: 0, background: 'transparent' }}>
          {(['overview', 'orders', 'voids'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`cat-pill ${activeTab === tab ? 'active' : ''}`}
              style={{ position: 'relative', textTransform: 'capitalize' }}
            >
              {tab}
              {tab === 'voids' && voidQueue.length > 0 && (
                <span style={{ 
                  position: 'absolute', top: -4, right: -4, background: 'var(--c-danger)', color: '#fff', 
                  borderRadius: '10px', fontSize: '9px', fontWeight: 900, padding: '1px 5px' 
                }}>
                  {voidQueue.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          {lastRefresh && (
            <span style={{ fontSize: 'var(--fs-label)', color: 'var(--c-text-disabled)', marginRight: 'var(--space-2)' }}>
              Updated {relativeTime(lastRefresh.toISOString())}
            </span>
          )}
          <button className="btn btn-secondary" onClick={fetchData} disabled={isRefreshing}>
            <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />
            Refresh
          </button>
          <button className="btn btn-primary" onClick={() => setOverlay('cash_management')}>
            <Banknote size={14} /> Cash Mgmt
          </button>
          <button className="btn btn-primary" style={{ background: 'var(--c-info)', borderColor: 'var(--c-info)' }} onClick={() => setOverlay('eod_report')}>
            <FileText size={14} /> EOD / Z-Report
          </button>
          <button className="btn btn-danger" onClick={() => setOverlay('shift_close')}>
            <Lock size={14} /> Close Shift
          </button>
        </div>
      </div>

      {/* ── Body ────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-5)' }}>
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
      <div className="footer-bar">
        <div className="footer-left" style={{ gap: 'var(--space-2)' }}>
          <NavBtn icon={Monitor} label="Counter" onClick={() => setOverlay('main_order')} />
          <NavBtn icon={LayoutDashboard} label="Floor" onClick={() => setOverlay('waiter_floor' as any)} />
          <NavBtn icon={PauseCircle} label="Hold Orders" onClick={() => setOverlay('hold_orders')} />
          <NavBtn icon={Search} label="Bill Inquiry" onClick={() => setOverlay('bill_inquiry')} />
        </div>
        <div className="footer-right">
          <button
            onClick={() => { logout(); setOverlay('login'); }}
            className="btn btn-ghost"
          >
            <LogOut size={14} /> Log out
          </button>
        </div>
      </div>
    </div>
  );
}

// ── OverviewTab ───────────────────────────────────────────────────────────────
function OverviewTab({ summary, activeOrders }: { summary: ShiftSummary | null; activeOrders: ActiveOrder[] }) {
  if (!summary) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)' }}>
        <RefreshCw size={32} className="spin" style={{ marginBottom: 'var(--space-3)' }} />
        <span>Loading shift data...</span>
      </div>
    );
  }

  const openedAt = new Date(summary.opened_at);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Shift opened time */}
      <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)' }}>
        Shift opened {openedAt.toLocaleDateString()} at {openedAt.toLocaleTimeString()} · {relativeTime(summary.opened_at)}
      </div>

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--space-3)' }}>
        <KpiCard label="Total Revenue" value={fmt(summary.total_revenue)} color="var(--c-success)" icon={Banknote} />
        <KpiCard label="Orders" value={String(summary.order_count)} color="var(--c-info)" icon={ShoppingBag} />
        <KpiCard label="Avg Ticket" value={fmt(summary.avg_ticket)} color="var(--c-primary)" icon={Ticket} />
        <KpiCard label="Cash Balance" value={fmt(summary.cash_balance)} color="var(--c-success)" icon={Banknote} />
        <KpiCard label="Total Discounts" value={fmt(summary.total_discounts)} color="var(--c-warning)" icon={Tag} />
        <KpiCard label="Voided Amount" value={fmt(summary.total_voids)} color="var(--c-danger)" icon={Ban} />
        <KpiCard label="Active Orders" value={String(activeOrders.length)} color="var(--c-warning)" icon={Clock} />
      </div>

      {/* Top items */}
      {summary.top_items.length > 0 && (
        <div>
          <h3 style={{ fontSize: 'var(--fs-section)', fontWeight: 600, color: 'var(--c-text-primary)', marginBottom: 'var(--space-3)' }}>
            Top Selling Items
          </h3>
          <div style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
            {summary.top_items.map((item, i) => (
              <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)', borderBottom: i < summary.top_items.length - 1 ? '1px solid var(--c-border)' : 'none' }}>
                <span style={{ 
                  width: 24, height: 24, borderRadius: '50%', background: 'var(--c-surface-3)', 
                  color: 'var(--c-text-muted)', fontSize: 'var(--fs-label)', fontWeight: 700, 
                  display: 'flex', alignItems: 'center', justifyContent: 'center' 
                }}>
                  {i + 1}
                </span>
                <span style={{ flex: 1, fontSize: 'var(--fs-standard)', color: 'var(--c-text-primary)' }}>{item.name}</span>
                <span style={{ fontSize: 'var(--fs-standard)', color: 'var(--c-text-muted)' }}>×{item.qty}</span>
                <span style={{ fontSize: 'var(--fs-standard)', fontWeight: 700, color: 'var(--c-text-primary)', fontVariantNumeric: 'tabular-nums' }}>{fmt(item.revenue)}</span>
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
    return <EmptyState icon={ShoppingBag} message="No active orders" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <span style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', marginBottom: 'var(--space-1)' }}>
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
    dine_in: 'var(--c-success)', takeaway: 'var(--c-warning)', delivery: 'var(--c-info)',
  };
  const typeColor = typeColors[order.order_type] ?? 'var(--c-text-muted)';

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)',
        background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 'var(--radius-lg)',
      }}
    >
      <span style={{ 
        fontSize: 'var(--fs-label)', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-pill)', 
        border: `1px solid ${typeColor}`, color: typeColor, flexShrink: 0 
      }}>
        {order.order_type.replace('_', '-')}
      </span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 'var(--fs-standard)', fontWeight: 600, color: 'var(--c-text-primary)' }}>
          Order {order.order_number ?? order.id.slice(-6)}
          {order.table_name && <span style={{ color: 'var(--c-text-secondary)', fontWeight: 500 }}> · {order.table_name}</span>}
          {order.waiter_name && <span style={{ color: 'var(--c-text-muted)', fontWeight: 400 }}> — {order.waiter_name}</span>}
        </div>
        <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', marginTop: 2 }}>
          {order.item_count} item{order.item_count !== 1 ? 's' : ''} · {relativeTime(order.created_at)}
        </div>
      </div>
      <span style={{ fontSize: 'var(--fs-section)', fontWeight: 700, color: 'var(--c-text-primary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
        {fmt(order.total)}
      </span>
      <button className="btn btn-secondary" onClick={onOpen} style={{ marginLeft: 'var(--space-2)' }}>
        Open <ChevronRight size={14} />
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
    return <EmptyState icon={CheckCircle2} message="No pending void requests" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <span style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-danger)', fontWeight: 600, marginBottom: 'var(--space-1)' }}>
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
        display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)',
        background: 'var(--c-surface)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-lg)',
      }}
    >
      <Ban size={24} className="text-danger" color="var(--c-danger)" />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 'var(--fs-standard)', fontWeight: 600, color: 'var(--c-text-primary)' }}>
          Order {req.order_number ?? req.order_id.slice(-6)} — Void Request
        </div>
        <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', marginTop: 2 }}>
          By {req.requested_by} · {relativeTime(req.created_at)}
        </div>
        <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-secondary)', marginTop: 4, fontStyle: 'italic' }}>
          "{req.reason}"
        </div>
      </div>
      <span style={{ fontSize: 'var(--fs-section)', fontWeight: 700, color: 'var(--c-danger)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
        {fmt(req.amount)}
      </span>
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginLeft: 'var(--space-3)', flexShrink: 0 }}>
        <button className="btn btn-secondary" onClick={onReject}>
          <XCircle size={14} /> Reject
        </button>
        <button className="btn btn-danger" onClick={onApprove}>
          <CheckCircle2 size={14} /> Approve
        </button>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function KpiCard({ label, value, color, icon: Icon }: { label: string; value: string; color: string; icon: React.ElementType }) {
  return (
    <div
      style={{
        padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-lg)',
        background: 'var(--c-surface)', border: '1px solid var(--c-border)',
        display: 'flex', flexDirection: 'column', gap: 'var(--space-2)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <Icon size={14} color={color} />
        <span style={{ fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--c-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {label}
        </span>
      </div>
      <span style={{ fontSize: 'var(--fs-large)', fontWeight: 700, color: 'var(--c-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
    </div>
  );
}

function NavBtn({ label, icon: Icon, onClick }: { label: string; icon: React.ElementType; onClick: () => void }) {
  return (
    <button className="btn btn-secondary" onClick={onClick}>
      <Icon size={14} /> {label}
    </button>
  );
}

function EmptyState({ icon: Icon, message }: { icon: React.ElementType; message: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-6)', color: 'var(--c-text-muted)', gap: 'var(--space-3)' }}>
      <Icon size={48} opacity={0.2} />
      <span style={{ fontSize: 'var(--fs-section)' }}>{message}</span>
    </div>
  );
}
