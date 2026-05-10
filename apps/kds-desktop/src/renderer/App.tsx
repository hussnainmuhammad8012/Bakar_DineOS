import { useState, useEffect } from 'react';
import type { KdsTicket, TicketStatus } from './types';
import { CheckCheck, ChefHat, Clock, Flame, Wifi, WifiOff, UtensilsCrossed } from 'lucide-react';
import { useKdsSocket } from './useKdsSocket';

// ── Config (in production, read from electron store / env) ──────────────────
const OUTLET_ID  = import.meta.env['VITE_OUTLET_ID']  ?? 'demo-outlet';
const TENANT_ID  = import.meta.env['VITE_TENANT_ID']  ?? 'demo-tenant';
const TOKEN      = import.meta.env['VITE_TOKEN']       ?? 'demo-token';
const OUTLET_NAME = import.meta.env['VITE_OUTLET_NAME'] ?? 'Main Kitchen';

// ── Filter config ────────────────────────────────────────────────────────────
const FILTERS: { key: TicketStatus | 'all'; label: string }[] = [
  { key: 'all',        label: 'All Tickets' },
  { key: 'new',        label: '🔴 New' },
  { key: 'in_kitchen', label: '🔵 In Kitchen' },
  { key: 'ready',      label: '🟢 Ready' },
];

// ── SLA targets in minutes ───────────────────────────────────────────────────
const SLA: Record<string, number> = {
  dine_in: 12, takeaway: 8, delivery: 25, advance: 60, catering: 120,
};

function useElapsedMinutes(isoDate: string) {
  const [elapsed, setElapsed] = useState(() =>
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000)
  );
  useEffect(() => {
    const h = setInterval(() =>
      setElapsed(Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000)), 10000);
    return () => clearInterval(h);
  }, [isoDate]);
  return elapsed;
}

function Clock24() {
  const [time, setTime] = useState(() => new Date().toLocaleTimeString('en-PK', { hour12: false }));
  useEffect(() => {
    const h = setInterval(() => setTime(new Date().toLocaleTimeString('en-PK', { hour12: false })), 1000);
    return () => clearInterval(h);
  }, []);
  return <span className="kds-clock">{time}</span>;
}

// ── Ticket Timer ─────────────────────────────────────────────────────────────
function TicketTimer({ ticket }: { ticket: KdsTicket }) {
  const elapsed = useElapsedMinutes(ticket.created_at);
  const target = SLA[ticket.order_type] ?? 15;
  const pct = (elapsed / target) * 100;
  const cls = pct >= 100 ? 'urgent' : pct >= 75 ? 'warn' : 'ok';

  return (
    <div className="ticket-timer">
      <span className={`timer-elapsed ${cls}`}>
        {elapsed}:{String(0).padStart(2, '0')} / {target}:00 min
      </span>
      <span className="timer-table">
        {ticket.table_name ? `Table: ${ticket.table_name}` : ticket.order_type.replace('_', ' ')}
      </span>
    </div>
  );
}

// ── Single Ticket Card ────────────────────────────────────────────────────────
function TicketCard({
  ticket,
  onBump,
  onComplete,
}: {
  ticket: KdsTicket;
  onBump: (id: string, next: TicketStatus) => void;
  onComplete: (id: string) => void;
}) {
  const elapsed = useElapsedMinutes(ticket.created_at);
  const target = SLA[ticket.order_type] ?? 15;
  const isUrgent = elapsed >= target;

  const nextStatus: Record<TicketStatus, TicketStatus | null> = {
    new: 'in_kitchen',
    in_kitchen: 'ready',
    ready: null,
    served: null,
  };
  const bumpLabel: Record<TicketStatus, string> = {
    new: 'Start Cooking',
    in_kitchen: 'Mark Ready',
    ready: 'Served',
    served: '',
  };
  const bumpClass: Record<TicketStatus, string> = {
    new: 'primary',
    in_kitchen: 'ready',
    ready: 'ready',
    served: '',
  };

  return (
    <div className={`ticket-card status-${ticket.status}${isUrgent ? ' urgent' : ''}`}>
      {/* Header */}
      <div className="ticket-header">
        <span className="ticket-number">
          #{ticket.bill_number ?? ticket.id.slice(-4).toUpperCase()}
        </span>
        <span className={`ticket-type-badge ${ticket.order_type}`}>
          {ticket.order_type.replace('_', ' ')}
        </span>
      </div>

      {/* Timer */}
      <TicketTimer ticket={ticket} />

      {/* Items */}
      <div className="ticket-items">
        {ticket.items.map(item => (
          <div key={item.id} className={`ticket-item${item.done ? ' done' : ''}`}>
            <span className="item-qty">×{item.qty}</span>
            <span className="item-name">{item.name}</span>
          </div>
        ))}
        {ticket.items.map(item =>
          item.modifiers.length > 0
            ? item.modifiers.map((m, i) => (
                <div key={`${item.id}-m-${i}`} className="item-modifier">↳ {m}</div>
              ))
            : null
        )}
        {ticket.remarks && (
          <div className="item-note">📝 {ticket.remarks}</div>
        )}
      </div>

      {/* Footer actions */}
      <div className="ticket-footer">
        {ticket.status === 'ready' ? (
          <button className="btn-bump ready" onClick={() => onComplete(ticket.id)}>
            <CheckCheck size={16} /> Served — Clear
          </button>
        ) : nextStatus[ticket.status] ? (
          <>
            <button
              className={`btn-bump ${bumpClass[ticket.status]}`}
              onClick={() => onBump(ticket.id, nextStatus[ticket.status]!)}
            >
              {ticket.status === 'new' ? <Flame size={16} /> : <CheckCheck size={16} />}
              {bumpLabel[ticket.status]}
            </button>
            <button className="btn-bump secondary" title="Recall / Un-bump"
              onClick={() => onBump(ticket.id, ticket.status === 'in_kitchen' ? 'new' : 'in_kitchen')}
            >↩</button>
          </>
        ) : null}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [filter, setFilter] = useState<TicketStatus | 'all'>('all');
  const { isConnected, tickets, bumpTicket, removeTicket } = useKdsSocket(OUTLET_ID, TENANT_ID, TOKEN);

  const filtered = filter === 'all'
    ? tickets
    : tickets.filter(t => t.status === filter);

  return (
    <div className="kds-root">
      {/* ─── Header ─── */}
      <header className="kds-header">
        <div className="kds-header-brand">
          <ChefHat size={22} />
          <span>Dine<span>OS</span> KDS</span>
        </div>
        <div className="kds-header-meta">
          <span className="kds-outlet-label">{OUTLET_NAME}</span>
          <Clock24 />
          <span className={`kds-status-dot${!isConnected ? ' offline' : ''}`} title={isConnected ? 'Connected' : 'Disconnected'} />
          {isConnected
            ? <Wifi size={18} color="#10b981" />
            : <WifiOff size={18} color="#ef4444" />
          }
        </div>
      </header>

      {/* ─── Filter Bar ─── */}
      <div className="kds-filter-bar">
        {FILTERS.map(f => (
          <button
            key={f.key}
            className={`filter-btn${filter === f.key ? ' active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
        <span className="kds-count-badge">
          Showing <strong>{filtered.length}</strong> of <strong>{tickets.length}</strong> tickets
        </span>
      </div>

      {/* ─── Ticket Grid ─── */}
      <div className="kds-grid">
        {filtered.length === 0 ? (
          <div className="kds-empty">
            <UtensilsCrossed size={64} />
            <p>
              {tickets.length === 0
                ? 'Waiting for orders…'
                : 'No tickets match this filter.'}
            </p>
          </div>
        ) : (
          filtered.map(ticket => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              onBump={bumpTicket}
              onComplete={removeTicket}
            />
          ))
        )}
      </div>
    </div>
  );
}
