import React, { useEffect, useState } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { PauseCircle, ArrowLeft, Clock, Undo2, Tag } from 'lucide-react';

function relativeTime(ts: number) {
  const diff = Math.floor((Date.now() - ts) / 60000);
  if (diff < 1) return 'just now';
  if (diff < 60) return `${diff}m ago`;
  const h = Math.floor(diff / 60);
  return `${h}h ${diff % 60}m ago`;
}

function fmt(n: number) {
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

export default function HoldOrdersScreen() {
  const { setOverlay } = useUIStore();
  const { init, setOrderId } = useActiveOrderStore();
  const [heldOrders, setHeldOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const result = (await window.pos.invoke('pos:order:list_held' as any, {} as any)) as any;
        setHeldOrders(result?.orders ?? []);
      } catch (err) {
        console.error('Failed to load held orders', err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  const handleRecall = (order: any) => {
    init('OUTLET001', 'day-1', 'reg-1', 'v1');
    setOrderId(order.id);
    setOverlay('main_order');
  };

  return (
    <div className="app-root" style={{ background: 'var(--c-bg)' }}>
      {/* Header */}
      <div className="header-bar" style={{ padding: '0 var(--space-4)' }}>
        <div className="header-brand">
          <PauseCircle size={20} className="text-secondary" />
          Held Orders
        </div>
        <div style={{ flex: 1, color: 'var(--c-text-muted)', fontSize: 'var(--fs-secondary)' }}>
          {heldOrders.length > 0 ? `${heldOrders.length} order${heldOrders.length !== 1 ? 's' : ''} on hold` : ''}
        </div>
        <button className="btn btn-ghost" onClick={() => setOverlay('main_order')}>
          <ArrowLeft size={14} /> Back to Order
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-5)' }}>
        {isLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)', gap: 'var(--space-3)' }}>
            <Clock size={24} /> Loading held orders...
          </div>
        ) : heldOrders.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)', gap: 'var(--space-3)' }}>
            <PauseCircle size={48} opacity={0.2} />
            <span style={{ fontSize: 'var(--fs-section)' }}>No orders on hold.</span>
            <button className="btn btn-secondary" onClick={() => setOverlay('main_order')}>
              Return to Counter
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 'var(--space-3)', alignContent: 'start' }}>
            {heldOrders.map(order => (
              <HoldCard key={order.id} order={order} onRecall={() => handleRecall(order)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HoldCard({ order, onRecall }: { order: any; onRecall: () => void }) {
  const elapsed = Math.floor((Date.now() - order.held_at) / 60000);
  const isUrgent = elapsed > 15;

  return (
    <div
      onClick={onRecall}
      style={{
        background: 'var(--c-surface)', border: `1px solid ${isUrgent ? 'var(--c-warning)' : 'var(--c-border)'}`,
        borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)', cursor: 'pointer',
        transition: 'all var(--motion-fast)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--c-surface-2)'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--c-surface)'; e.currentTarget.style.transform = 'none'; }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 'var(--fs-section)', fontWeight: 700, color: 'var(--c-text-primary)' }}>
            {order.table ? `Table ${order.table}` : 'Takeaway'}
          </div>
          {order.order_number && (
            <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)' }}>#{order.order_number}</div>
          )}
        </div>
        {order.total != null && (
          <span style={{ fontSize: 'var(--fs-standard)', fontWeight: 700, color: 'var(--c-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
            {fmt(order.total)}
          </span>
        )}
      </div>

      {order.reason && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--fs-secondary)', color: 'var(--c-text-secondary)', fontStyle: 'italic' }}>
          <Tag size={11} /> {order.reason}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--fs-secondary)', color: isUrgent ? 'var(--c-warning)' : 'var(--c-text-muted)' }}>
          <Clock size={11} /> {relativeTime(order.held_at)}
        </div>
        <button
          className="btn btn-primary"
          onClick={(e) => { e.stopPropagation(); onRecall(); }}
          style={{ height: '24px', padding: '0 10px', fontSize: 'var(--fs-secondary)' }}
        >
          <Undo2 size={11} /> Recall
        </button>
      </div>
    </div>
  );
}
