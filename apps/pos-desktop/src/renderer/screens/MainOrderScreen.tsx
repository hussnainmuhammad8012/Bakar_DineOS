/**
 * Screen 3 — Main Order Entry (Part 7.3 — the most critical screen)
 *
 * Layout (1280×800 baseline):
 * LEFT 340px — Cart panel
 * CENTER 760px — Menu items grid
 * RIGHT 180px — Order meta
 *
 * All interactions are optimistic (update store immediately, persist via IPC).
 */
import React, { useState, useCallback, useEffect } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useMenuStore, useTablesStore, useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { ulid } from '@pos/sync-protocol';

const ORDER_TYPES = ['dine_in', 'takeaway', 'delivery', 'advance', 'catering'] as const;

export default function MainOrderScreen() {
  const { order, addItem, removeItem, updateQty, setOrderType, setDiscount, setRemarks, clear } = useActiveOrderStore();
  const { categories, items, availability } = useMenuStore();
  const { user, can } = useAuthStore();
  const { setOverlay } = useUIStore();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [startTime] = useState(Date.now());
  const [seedCount, setSeedCount] = useState(0);

  // Fetch menu on mount (Part 7.3)
  useEffect(() => {
    const loadMenu = async () => {
      try {
        console.log('[Menu] Fetching from main process...');
        const data = await window.pos.invoke('pos:menu:get_for_outlet', { outlet_id: 'OUTLET001' });
        console.log('[Menu] Received data:', data);
        useMenuStore.getState().load(data);
      } catch (err) {
        console.error('[Menu] Failed to load:', err);
      }
    };
    loadMenu();
  }, []);

  const filteredItems = selectedCategory
    ? items.filter(i => i.category_id === selectedCategory)
    : items;

  const availabilityMap = Object.fromEntries(
    availability.map(a => [a.item_id, a.is_available])
  );

  const handleAddItem = useCallback((item: typeof items[0]) => {
    const isAvailable = availabilityMap[item.id] !== false;
    if (!isAvailable) return;

    addItem({
      id: ulid(),
      menu_item_id: item.id,
      variant_id: null,
      name: item.name,
      qty: 1,
      unit_price: item.base_price,
      modifiers: [],
      special_instructions: null,
    });
  }, [addItem, availabilityMap]);

  const handleSave = useCallback(async () => {
    if (order.items.length === 0) return;
    try {
      const id = order.id ?? ulid();
      useActiveOrderStore.getState().setOrderId(id);
      await window.pos.invoke('pos:order:create', {
        id,
        outlet_id: order.outlet_id,
        business_day_id: order.business_day_id,
        register_id: order.register_id,
        order_type: order.order_type,
        table_id: order.table_id,
        waiter_user_id: order.waiter_user_id,
        customer_id: order.customer_id,
        platform_pricing: order.platform_pricing,
        menu_version_id: order.menu_version_id || 'v1',
        items: order.items.map(i => ({
          id: i.id,
          menu_item_id: i.menu_item_id,
          name: i.name,
          variant_id: i.variant_id,
          qty: i.qty,
          unit_price_pkr: i.unit_price,
          subtotal_pkr: i.lineTotal,
          modifiers: i.modifiers.map(m => ({ modifier_id: m.modifier_id, qty: 1, unit_price_pkr: m.price })),
          special_instructions: i.special_instructions,
        })),
        discount_pct: order.discount_pct,
        gst_pct: order.gst_pct,
        service_charge_pct: order.service_charge_pct,
        remarks: order.remarks,
      });
      // Print kitchen ticket
      const printRes = await window.pos.invoke('pos:order:print_kitchen', { order_id: id });
      if (!printRes.success) {
        alert(`Order ${id.slice(-6)} saved, but Kitchen Printer error: ${printRes.error}`);
      }
      return id;
    } catch (err) {
      console.error('[Order] Save failed:', err);
      throw err;
    }
  }, [order]);

  const handlePay = async () => {
    if (order.items.length === 0) return;
    try {
      if (!order.id) {
        await handleSave();
      }
      setOverlay('payment');
    } catch (err) {
      alert('Failed to initialize order for payment');
    }
  };

  const handleHold = async () => {
    if (!order.id) {
      await handleSave();
    }
    await window.pos.invoke('pos:order:hold', { order_id: order.id! });
    clear();
    setOverlay('hold_orders');
  };


  return (
    <div className="main-order-screen">
      {/* Offline Banner */}
      <SyncStatusBanner />

      <div className="order-layout">
        {/* LEFT — Cart */}
        <div className="cart-panel">
          <CartHeader orderType={order.order_type} onTypeChange={setOrderType} />

          <div className="cart-items">
            {order.items.length === 0 ? (
              <div className="cart-empty">
                <span>🛒</span>
                <p>Add items to start</p>
              </div>
            ) : (
              order.items.map(item => (
                <CartLineItem
                  key={item.id}
                  item={item}
                  onRemove={() => removeItem(item.id)}
                  onQtyChange={(qty) => qty <= 0 ? removeItem(item.id) : updateQty(item.id, qty)}
                />
              ))
            )}
          </div>

          <div className="cart-totals">
            <div className="total-row"><span>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
            {order.discount_pct > 0 && (
              <div className="total-row discount"><span>Discount ({order.discount_pct}%)</span><span>-{fmt(order.discountAmount)}</span></div>
            )}
            <div className="total-row"><span>GST ({order.gst_pct}%)</span><span>{fmt(order.gstAmount)}</span></div>
            {order.service_charge_pct > 0 && (
              <div className="total-row"><span>Service ({order.service_charge_pct}%)</span><span>{fmt(order.serviceChargeAmount)}</span></div>
            )}
            <div className="total-row grand"><span>Grand Total</span><span>{fmt(order.total)}</span></div>
          </div>

          <div className="cart-actions">
            <button className="btn btn-secondary" onClick={handleHold} disabled={!order.id}>HOLD</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={order.items.length === 0}>SAVE & PRINT</button>
          </div>
          <div className="cart-actions-row2">
            <button className="btn btn-ghost" onClick={() => setShowDiscountModal(true)}>DISCOUNT</button>
            <button className="btn btn-ghost" onClick={() => setShowRemarksModal(true)}>REMARKS</button>
            <button className="btn btn-success" onClick={handlePay} disabled={order.items.length === 0}>PAY</button>
            <button className="btn btn-ghost" style={{fontSize: '10px'}} onClick={() => window.location.reload()}>REFRESH APP</button>
          </div>
        </div>

        {/* CENTER — Menu Grid */}
        <div className="menu-panel">
          {/* Category tabs */}
          <div className="category-tabs">
            <button
              className={`cat-tab ${!selectedCategory ? 'active' : ''}`}
              onClick={() => setSelectedCategory(null)}
            >📋 All Items</button>
            {categories.filter(c => c.is_active).map(cat => (
              <button
                key={cat.id}
                className={`cat-tab ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >{cat.name}</button>
            ))}
          </div>

          {/* Current category label */}
          {selectedCategory && categories.length > 0 && (
            <div style={{padding: '8px 16px', background: 'rgba(79,110,247,0.08)', borderBottom: '1px solid var(--color-border)', fontSize: '12px', color: 'var(--color-text-muted)', fontWeight: 600}}>
              Showing {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''} in {categories.find(c => c.id === selectedCategory)?.name || 'Selected'}
            </div>
          )}

          {/* Item grid */}
          <div className="item-grid">
            {filteredItems.length === 0 ? (
              <div style={{gridColumn: '1/-1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px', color: 'var(--color-text-muted)', textAlign: 'center'}}>
                <div style={{fontSize: '48px', marginBottom: '16px'}}>🔍</div>
                <p>No items in this category</p>
              </div>
            ) : (
              filteredItems.map(item => {
                const isAvailable = availabilityMap[item.id] !== false;
                return (
                  <ProductTile
                    key={item.id}
                    item={item}
                    isAvailable={isAvailable}
                    onClick={() => handleAddItem(item)}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT — Order meta */}
        <div className="order-meta-panel">
          <div className="meta-field">
            <label>Type</label>
            <OrderTypeSelector value={order.order_type} onChange={setOrderType} />
          </div>
          <div className="meta-field">
            <label>Platform</label>
            <span className="meta-value">{order.platform_pricing}</span>
          </div>
          <SlaTimer startTime={startTime} orderType={order.order_type} />
        </div>
      </div>

      {showDiscountModal && (
        <DiscountModal
          currentPct={order.discount_pct}
          onApply={(pct) => { setDiscount(pct); setShowDiscountModal(false); }}
          onClose={() => setShowDiscountModal(false)}
          requireManagerPin={order.discount_pct > 20}
        />
      )}
      {showRemarksModal && (
        <RemarksModal
          current={order.remarks ?? ''}
          onApply={(remarks) => { setRemarks(remarks); setShowRemarksModal(false); }}
          onClose={() => setShowRemarksModal(false)}
        />
      )}
      
      {/* Debug Info */}
      <div style={{position: 'fixed', bottom: 5, right: 5, fontSize: '10px', opacity: 0.5}}>
        Items: {items.length} | Cats: {categories.length}
      </div>
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function fmt(n: number) {
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;
}

function SyncStatusBanner() {
  return <div id="sync-status-banner" className="sync-banner" />;
}

function CartHeader({ orderType, onTypeChange }: { orderType: string; onTypeChange: (t: any) => void }) {
  return (
    <div className="cart-header">
      <span className="cart-title">Current Order</span>
    </div>
  );
}

function CartLineItem({ item, onRemove, onQtyChange }: {
  item: { id: string; name: string; qty: number; unit_price: number; lineTotal: number };
  onRemove: () => void;
  onQtyChange: (qty: number) => void;
}) {
  return (
    <div className="cart-line">
      <div className="cart-line-info">
        <span className="cart-item-name">{item.name}</span>
        <span className="cart-item-price">{fmt(item.unit_price)}</span>
      </div>
      <div className="cart-line-controls">
        <button className="qty-btn" onClick={() => onQtyChange(item.qty - 1)}>−</button>
        <span className="qty-value">{item.qty}</span>
        <button className="qty-btn" onClick={() => onQtyChange(item.qty + 1)}>+</button>
        <span className="line-total">{fmt(item.lineTotal)}</span>
        <button className="remove-btn" onClick={onRemove}>✕</button>
      </div>
    </div>
  );
}

function ProductTile({ item, isAvailable, onClick }: { item: any; isAvailable: boolean; onClick: () => void }) {
  return (
    <button
      className={`product-tile ${!isAvailable ? 'unavailable' : ''}`}
      onClick={onClick}
      disabled={!isAvailable}
    >
      {item.image_url && <img src={item.image_url} alt={item.name} className="tile-img" />}
      {!isAvailable && <div className="tile-badge-86">86</div>}
      <div className="tile-name">{item.name}</div>
      <div className="tile-price">{fmt(item.base_price)}</div>
    </button>
  );
}

function OrderTypeSelector({ value, onChange }: { value: string; onChange: (t: any) => void }) {
  const labels: Record<string, string> = {
    dine_in: 'Dine-In', takeaway: 'Takeaway', delivery: 'Delivery',
    advance: 'Advance', catering: 'Catering',
  };
  return (
    <select className="meta-select" value={value} onChange={e => onChange(e.target.value)}>
      {ORDER_TYPES.map(t => <option key={t} value={t}>{labels[t]}</option>)}
    </select>
  );
}

function SlaTimer({ startTime, orderType }: { startTime: number; orderType: string }) {
  const targets: Record<string, number> = { dine_in: 12, takeaway: 8, delivery: 25, advance: 60, catering: 120 };
  const targetMin = targets[orderType] ?? 15;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const handle = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 60000)), 10000);
    return () => clearInterval(handle);
  }, [startTime]);

  const pct = (elapsed / targetMin) * 100;
  const color = pct >= 100 ? 'red' : pct >= 80 ? 'amber' : 'green';

  return (
    <div className="meta-field">
      <label>SLA</label>
      <span className={`sla-timer sla-${color}`}>{elapsed}:{String(0).padStart(2,'0')} / {targetMin}:00</span>
    </div>
  );
}

function DiscountModal({ currentPct, onApply, onClose, requireManagerPin }: {
  currentPct: number; onApply: (pct: number) => void; onClose: () => void; requireManagerPin: boolean;
}) {
  const [pct, setPct] = useState(currentPct);
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h3>Apply Discount</h3>
        <input type="number" min={0} max={100} value={pct} onChange={e => setPct(Number(e.target.value))} className="modal-input" />
        <div className="modal-actions">
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={() => onApply(pct)} className="btn btn-primary">Apply</button>
        </div>
      </div>
    </div>
  );
}

function RemarksModal({ current, onApply, onClose }: { current: string; onApply: (r: string) => void; onClose: () => void }) {
  const [text, setText] = useState(current);
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h3>Order Remarks</h3>
        <textarea value={text} onChange={e => setText(e.target.value)} maxLength={2000} rows={5} className="modal-textarea" />
        <div className="modal-actions">
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={() => onApply(text)} className="btn btn-primary">Save</button>
        </div>
      </div>
    </div>
  );
}
