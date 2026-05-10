'use client';
/**
 * POS-012 — Customer Facing Display (CFD)
 *
 * This screen is meant to be opened on a secondary monitor facing the customer.
 * It listens to order updates via WebSocket/IPC (from the main POS window)
 * and displays the current order items, running total, and a promotional carousel.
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

const DEFAULT_STATE: CFDState = {
  order_id: null,
  items: [],
  subtotal: 0,
  tax: 0,
  total: 0,
  status: 'idle',
};

// Mock promotional slides for the CFD carousel
const PROMO_SLIDES = [
  { id: 1, text: 'Try our new Zinger Burger Combo!', bg: '#ef4444' },
  { id: 2, text: 'Get 20% off on all Desserts today.', bg: '#3b82f6' },
  { id: 3, text: 'Join our Loyalty Program for free drinks.', bg: '#22c55e' },
];

export default function CustomerFacingDisplay() {
  const [state, setState] = useState<CFDState>(DEFAULT_STATE);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    // Listen for state updates from the main POS app (via IPC or BroadcastChannel)
    const channel = new BroadcastChannel('cfd_sync');

    channel.onmessage = (event) => {
      if (event.data?.type === 'UPDATE_ORDER') {
        setState(event.data.payload);
      } else if (event.data?.type === 'CLEAR_ORDER') {
        setState(DEFAULT_STATE);
      }
    };

    return () => {
      channel.close();
    };
  }, []);

  // Promo carousel timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 5000); // 5 seconds per slide

    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', backgroundColor: '#000', color: '#fff', fontFamily: 'sans-serif' }}>
      
      {/* Left side: Order Details */}
      <div style={{ width: '40%', display: 'flex', flexDirection: 'column', borderRight: '2px solid #333' }}>
        
        {/* Header */}
        <div style={{ padding: '24px', backgroundColor: '#111', borderBottom: '1px solid #333' }}>
          <h1 style={{ margin: 0, fontSize: '28px', color: '#fff' }}>Your Order</h1>
          {state.status === 'idle' && <p style={{ color: '#888', margin: '8px 0 0' }}>Welcome! Please place your order.</p>}
        </div>

        {/* Item List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
          {state.items.length === 0 ? (
            <div style={{ color: '#555', fontSize: '20px', textAlign: 'center', marginTop: '100px' }}>
              No items yet
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {state.items.map((item) => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '20px' }}>
                  <div style={{ flex: 1 }}>
                    <span style={{ fontWeight: 'bold' }}>{item.qty}x</span> {item.name}
                  </div>
                  <div style={{ color: '#22c55e', fontWeight: 'bold' }}>
                    Rs {item.line_total_pkr.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals Footer */}
        <div style={{ padding: '24px', backgroundColor: '#111', borderTop: '2px solid #333' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '18px', color: '#888', marginBottom: '8px' }}>
            <span>Subtotal</span>
            <span>Rs {state.subtotal.toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '18px', color: '#888', marginBottom: '16px' }}>
            <span>Tax</span>
            <span>Rs {state.tax.toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '36px', fontWeight: 'bold', color: '#fff' }}>
            <span>Total</span>
            <span style={{ color: '#22c55e' }}>Rs {state.total.toLocaleString()}</span>
          </div>

          {state.status === 'payment' && (
            <div style={{ marginTop: '20px', padding: '16px', backgroundColor: '#3b82f6', borderRadius: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '24px' }}>
              Please complete payment
            </div>
          )}
          {state.status === 'completed' && (
            <div style={{ marginTop: '20px', padding: '16px', backgroundColor: '#22c55e', borderRadius: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '24px', color: '#000' }}>
              Thank you! Order Complete
            </div>
          )}
        </div>
      </div>

      {/* Right side: Promotional Media / Carousel */}
      <div style={{ width: '60%', position: 'relative', overflow: 'hidden' }}>
        {PROMO_SLIDES.map((slide, index) => (
          <div
            key={slide.id}
            style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: slide.bg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px',
              textAlign: 'center',
              opacity: index === currentSlide ? 1 : 0,
              transition: 'opacity 1s ease-in-out',
            }}
          >
            <h2 style={{ fontSize: '64px', fontWeight: 'bold', color: '#fff', textShadow: '0 4px 12px rgba(0,0,0,0.3)' }}>
              {slide.text}
            </h2>
          </div>
        ))}
      </div>

    </div>
  );
}
