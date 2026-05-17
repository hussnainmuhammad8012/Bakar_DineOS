/**
 * POS-012 — Customer Facing Display (CFD)
 *
 * Opens on a secondary monitor facing the customer.
 * Listens to order updates via BroadcastChannel from the main POS window.
 * Shows current order items, running total, and a promotional carousel.
 */
import React, { useState, useEffect } from 'react';

interface OrderItem {
  id: string;
  name: string;
  qty: number;
  unit_price_pkr: number;
  line_total_pkr: number;
}

interface CFDState {
  order_id: string | null;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'idle' | 'ordering' | 'payment' | 'completed';
}

const DEFAULT_STATE: CFDState = { order_id: null, items: [], subtotal: 0, tax: 0, total: 0, status: 'idle' };

const PROMO_SLIDES = [
  { id: 1, headline: 'Fresh & Delicious', sub: 'Try our chef specials today', gradient: 'linear-gradient(135deg, #1a1d27 0%, #0f1523 100%)', accent: '#3B82F6' },
  { id: 2, headline: '20% Off Desserts', sub: 'Only available today — don\'t miss out!', gradient: 'linear-gradient(135deg, #1a1d27 0%, #1a0f23 100%)', accent: '#8B5CF6' },
  { id: 3, headline: 'Loyalty Rewards', sub: 'Earn points with every purchase', gradient: 'linear-gradient(135deg, #1a1d27 0%, #0f1a14 100%)', accent: '#10B981' },
];

function fmt(n: number) {
  return `Rs ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

export default function CustomerFacingDisplay() {
  const [state, setState] = useState<CFDState>(DEFAULT_STATE);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const channel = new BroadcastChannel('cfd_sync');
    channel.onmessage = (event) => {
      if (event.data?.type === 'UPDATE_ORDER') setState(event.data.payload);
      else if (event.data?.type === 'CLEAR_ORDER') setState(DEFAULT_STATE);
    };
    return () => channel.close();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % PROMO_SLIDES.length), 5000);
    return () => clearInterval(timer);
  }, []);

  // Clock tick for idle display
  useEffect(() => {
    const t = setInterval(() => setTick((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const slide = PROMO_SLIDES[currentSlide]!;
  const hasItems = state.items.length > 0;

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#0B0E14', color: '#F3F4F6', fontFamily: "'Inter', system-ui, sans-serif", overflow: 'hidden' }}>

      {/* ── Left: Order Panel ───────────────────────────────────────── */}
      <div style={{ width: '42%', display: 'flex', flexDirection: 'column', borderRight: '1px solid #1F2435', background: '#12161F' }}>

        {/* Brand header */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #1F2435', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Dine-OS</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
              {state.status === 'idle' ? 'Welcome! Ready to order.' : `Order ${state.order_id?.slice(-6) ?? ''}`}
            </div>
          </div>
          <div style={{ fontSize: 13, color: '#6B7280', fontVariantNumeric: 'tabular-nums' }}>
            {new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {/* Items */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
          {!hasItems ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#374151', gap: 12 }}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>
              <span style={{ fontSize: 16 }}>Awaiting order...</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {state.items.map((item, i) => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 0', borderBottom: i < state.items.length - 1 ? '1px solid #1F2435' : 'none' }}>
                  <div style={{ flex: 1 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: '50%', background: '#1A1F2B', color: '#9CA3AF', fontSize: 12, fontWeight: 700, marginRight: 10 }}>
                      {item.qty}
                    </span>
                    <span style={{ fontSize: 17, fontWeight: 500, color: '#F3F4F6' }}>{item.name}</span>
                    {item.qty > 1 && (
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4, marginLeft: 34 }}>
                        {fmt(item.unit_price_pkr)} × {item.qty}
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: 17, fontWeight: 700, color: '#10B981', fontVariantNumeric: 'tabular-nums', flexShrink: 0, marginLeft: 12 }}>
                    {fmt(item.line_total_pkr)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals */}
        <div style={{ padding: '20px 24px', background: '#0B0E14', borderTop: '1px solid #1F2435' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#6B7280', marginBottom: 8 }}>
            <span>Subtotal</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(state.subtotal)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#6B7280', marginBottom: 16 }}>
            <span>Tax</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(state.tax)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 20, fontWeight: 700 }}>Total</span>
            <span style={{ fontSize: 36, fontWeight: 900, color: '#10B981', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
              {fmt(state.total)}
            </span>
          </div>

          {state.status === 'payment' && (
            <div style={{ marginTop: 16, padding: '14px 20px', background: '#1D4ED8', borderRadius: 10, textAlign: 'center', fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>
              Please Complete Payment
            </div>
          )}
          {state.status === 'completed' && (
            <div style={{ marginTop: 16, padding: '14px 20px', background: '#065F46', border: '1px solid #10B981', borderRadius: 10, textAlign: 'center', fontSize: 20, fontWeight: 700, color: '#10B981' }}>
              ✓ Thank You! Order Complete
            </div>
          )}
        </div>
      </div>

      {/* ── Right: Promo Carousel ────────────────────────────────────── */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {PROMO_SLIDES.map((s, i) => (
          <div
            key={s.id}
            style={{
              position: 'absolute', inset: 0, background: s.gradient,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48,
              opacity: i === currentSlide ? 1 : 0, transition: 'opacity 0.8s ease-in-out',
            }}
          >
            {/* Accent glow blob */}
            <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: s.accent, opacity: 0.06, filter: 'blur(100px)', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />

            <div style={{ position: 'relative', textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase', color: s.accent, marginBottom: 20 }}>
                Today's Special
              </div>
              <h2 style={{ fontSize: 64, fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1.1, marginBottom: 20, color: '#F3F4F6' }}>
                {s.headline}
              </h2>
              <p style={{ fontSize: 22, color: '#9CA3AF', fontWeight: 400, maxWidth: 480 }}>
                {s.sub}
              </p>
            </div>

            {/* Slide dots */}
            <div style={{ position: 'absolute', bottom: 32, display: 'flex', gap: 8 }}>
              {PROMO_SLIDES.map((_, di) => (
                <div key={di} style={{ width: di === currentSlide ? 24 : 8, height: 8, borderRadius: 4, background: di === currentSlide ? s.accent : '#2A3143', transition: 'all 0.3s' }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
