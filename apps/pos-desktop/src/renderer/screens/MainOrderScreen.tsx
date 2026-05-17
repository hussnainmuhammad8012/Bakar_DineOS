import React, { useState, useCallback, useEffect } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useMenuStore, useTablesStore, useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { ulid } from '@pos/sync-protocol';
import { 
  ShoppingCart, 
  Search, 
  Plus, 
  Minus, 
  X, 
  Save, 
  PauseCircle, 
  CreditCard, 
  Percent, 
  MessageSquare,
  Clock,
  RefreshCw,
  UtensilsCrossed,
  ShoppingBag,
  Truck,
  Calendar,
  Briefcase
} from 'lucide-react';

const ORDER_TYPES = ['dine_in', 'takeaway', 'delivery', 'advance', 'catering'] as const;

export default function MainOrderScreen() {
  const { order, addItem, removeItem, updateQty, setOrderType, setDiscount, setRemarks, clear } = useActiveOrderStore();
  const { categories, items, availability } = useMenuStore();
  const { user, can } = useAuthStore();
  const { setOverlay } = useUIStore();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [startTime] = useState(Date.now());

  // Fetch menu on mount
  useEffect(() => {
    const loadMenu = async () => {
      try {
        const data = await window.pos.invoke('pos:menu:get_for_outlet', { outlet_id: 'OUTLET001' });
        useMenuStore.getState().load(data);
      } catch (err) {
        console.error('[Menu] Failed to load:', err);
      }
    };
    loadMenu();
  }, []);

  let filteredItems = items;
  if (selectedCategory) {
    filteredItems = filteredItems.filter(i => i.category_id === selectedCategory);
  }
  if (searchQuery.trim() !== '') {
    const q = searchQuery.toLowerCase();
    filteredItems = filteredItems.filter(i => i.name.toLowerCase().includes(q));
  }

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
    <div className="app-root">
      {/* Offline Banner could go here if needed, but keeping it clean for now */}

      <div className="order-layout">
        {/* LEFT — Cart Panel */}
        <div className="order-panel">
          <div className="order-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontWeight: 600 }}>
              <ShoppingCart size={16} color="var(--c-primary)" />
              Current Order
            </div>
            <OrderTypeSelector value={order.order_type} onChange={setOrderType} />
          </div>

          <div className="order-items-list">
            {order.items.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)', gap: 'var(--space-3)' }}>
                <ShoppingCart size={48} opacity={0.2} />
                <span className="text-secondary">Cart is empty</span>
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

          <div className="order-summary">
            <div className="summary-row"><span>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
            {order.discount_pct > 0 && (
              <div className="summary-row" style={{ color: 'var(--c-success)' }}>
                <span>Discount ({order.discount_pct}%)</span>
                <span>-{fmt(order.discountAmount)}</span>
              </div>
            )}
            <div className="summary-row"><span>GST ({order.gst_pct}%)</span><span>{fmt(order.gstAmount)}</span></div>
            {order.service_charge_pct > 0 && (
              <div className="summary-row"><span>Service ({order.service_charge_pct}%)</span><span>{fmt(order.serviceChargeAmount)}</span></div>
            )}
            <div className="summary-row total"><span>Grand Total</span><span>{fmt(order.total)}</span></div>
          </div>

          <div className="order-actions" style={{ padding: 'var(--space-2)' }}>
             <button className="btn btn-ghost" onClick={() => setShowDiscountModal(true)} title="Discount">
              <Percent size={14} />
            </button>
            <button className="btn btn-ghost" onClick={() => setShowRemarksModal(true)} title="Remarks">
              <MessageSquare size={14} />
            </button>
            
            <button className="btn btn-secondary" onClick={handleHold} disabled={!order.id} style={{ gridColumn: 'span 2' }}>
              <PauseCircle size={14} /> HOLD
            </button>
            <button className="btn btn-primary" onClick={handleSave} disabled={order.items.length === 0} style={{ gridColumn: 'span 2' }}>
              <Save size={14} /> SAVE & PRINT
            </button>
            <button className="btn btn-success btn-pay" onClick={handlePay} disabled={order.items.length === 0} style={{ gridColumn: 'span 2', background: 'var(--c-success)', color: '#fff', height: '40px' }}>
              <CreditCard size={18} /> PAY {fmt(order.total)}
            </button>
          </div>
        </div>

        {/* CENTER — Menu Grid */}
        <div className="product-area">
          <div className="category-tabs" style={{ display: 'flex', alignItems: 'center' }}>
             <div className="header-search" style={{ width: '200px', marginRight: 'var(--space-3)' }}>
              <Search className="header-search-icon" />
              <input 
                type="text" 
                placeholder="Search items..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <button
              className={`cat-pill ${!selectedCategory ? 'active' : ''}`}
              onClick={() => setSelectedCategory(null)}
            >All Items</button>
            {categories.filter(c => c.is_active).map(cat => (
              <button
                key={cat.id}
                className={`cat-pill ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >{cat.name}</button>
            ))}
          </div>

          <div className="product-grid">
            {filteredItems.length === 0 ? (
              <div style={{ gridColumn: '1/-1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-6)', color: 'var(--c-text-muted)' }}>
                <Search size={48} opacity={0.2} style={{ marginBottom: 'var(--space-3)' }} />
                <p>No items found</p>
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

        {/* RIGHT — Order Meta (Optional, can be merged or simplified) */}
        <div className="order-panel" style={{ width: '240px', borderLeft: '1px solid var(--c-border)', borderRight: 'none' }}>
           <div className="order-panel-header">
              <span style={{ fontWeight: 600 }}>Order Meta</span>
           </div>
           <div style={{ padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Platform</label>
                <div style={{ background: 'var(--c-surface-2)', padding: '6px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--c-border)' }}>
                  {order.platform_pricing}
                </div>
              </div>
              
              <SlaTimer startTime={startTime} orderType={order.order_type} />
              
              {order.remarks && (
                <div>
                  <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Remarks</label>
                  <div style={{ background: 'var(--c-warning-bg)', color: 'var(--c-warning)', padding: '8px', borderRadius: 'var(--radius-md)', fontSize: 'var(--fs-secondary)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                    {order.remarks}
                  </div>
                </div>
              )}
           </div>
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
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function fmt(n: number) {
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;
}

function CartLineItem({ item, onRemove, onQtyChange }: {
  item: { id: string; name: string; qty: number; unit_price: number; lineTotal: number };
  onRemove: () => void;
  onQtyChange: (qty: number) => void;
}) {
  return (
    <div className="order-line">
      <div className="order-line-title">
        <span>{item.name}</span>
        <button onClick={onRemove} style={{ background: 'none', border: 'none', color: 'var(--c-text-muted)', cursor: 'pointer' }}>
          <X size={14} />
        </button>
      </div>
      <div className="order-line-meta">
        <div className="order-qty-control">
          <button className="order-qty-btn" onClick={() => onQtyChange(item.qty - 1)}><Minus size={12} /></button>
          <span style={{ fontSize: '13px', fontWeight: 500, minWidth: '16px', textAlign: 'center', color: 'var(--c-text-primary)' }}>{item.qty}</span>
          <button className="order-qty-btn" onClick={() => onQtyChange(item.qty + 1)}><Plus size={12} /></button>
        </div>
        <span style={{ fontWeight: 500, color: 'var(--c-text-primary)' }}>{fmt(item.lineTotal)}</span>
      </div>
    </div>
  );
}

function ProductTile({ item, isAvailable, onClick }: { item: any; isAvailable: boolean; onClick: () => void }) {
  return (
    <div
      className="product-card"
      onClick={isAvailable ? onClick : undefined}
      style={{ opacity: isAvailable ? 1 : 0.5, cursor: isAvailable ? 'pointer' : 'not-allowed' }}
    >
      <div className="product-name">{item.name}</div>
      <div className="product-price">{fmt(item.base_price)}</div>
      {!isAvailable && (
        <div style={{ position: 'absolute', top: 4, right: 4, background: 'var(--c-danger)', color: '#fff', fontSize: '10px', padding: '2px 4px', borderRadius: '4px', fontWeight: 600 }}>
          86
        </div>
      )}
    </div>
  );
}

function OrderTypeSelector({ value, onChange }: { value: string; onChange: (t: any) => void }) {
  const typeIcons: Record<string, React.ReactNode> = {
    dine_in: <UtensilsCrossed size={14} />,
    takeaway: <ShoppingBag size={14} />,
    delivery: <Truck size={14} />,
    advance: <Calendar size={14} />,
    catering: <Briefcase size={14} />
  };

  const labels: Record<string, string> = {
    dine_in: 'Dine-In', takeaway: 'Takeaway', delivery: 'Delivery',
    advance: 'Advance', catering: 'Catering',
  };

  return (
    <div style={{ position: 'relative' }}>
      <select 
        value={value} 
        onChange={e => onChange(e.target.value)}
        style={{
          appearance: 'none',
          background: 'var(--c-surface)',
          border: '1px solid var(--c-border)',
          borderRadius: 'var(--radius-md)',
          padding: '4px 24px 4px 28px',
          color: 'var(--c-text-primary)',
          fontSize: 'var(--fs-secondary)',
          fontWeight: 500,
          cursor: 'pointer',
          outline: 'none'
        }}
      >
        {ORDER_TYPES.map(t => <option key={t} value={t}>{labels[t]}</option>)}
      </select>
      <div style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--c-text-muted)', display: 'flex' }}>
        {typeIcons[value] || <UtensilsCrossed size={14} />}
      </div>
    </div>
  );
}

function SlaTimer({ startTime, orderType }: { startTime: number; orderType: string }) {
  const targets: Record<string, number> = { dine_in: 12, takeaway: 8, delivery: 25, advance: 60, catering: 120 };
  const targetMin = targets[orderType] ?? 15;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const handle = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 60000)), 1000);
    return () => clearInterval(handle);
  }, [startTime]);

  const pct = (elapsed / targetMin) * 100;
  let colorVar = 'var(--c-success)';
  let bgVar = 'var(--c-success-bg)';
  if (pct >= 100) { colorVar = 'var(--c-danger)'; bgVar = 'var(--c-danger-bg)'; }
  else if (pct >= 80) { colorVar = 'var(--c-warning)'; bgVar = 'var(--c-warning-bg)'; }

  return (
    <div>
      <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>SLA Timer</label>
      <div style={{ 
        display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
        background: bgVar, color: colorVar, 
        padding: '8px 12px', borderRadius: 'var(--radius-md)', 
        fontWeight: 600, border: `1px solid ${colorVar}`, opacity: 0.8 
      }}>
        <Clock size={16} />
        <span>{elapsed}:{String(0).padStart(2,'0')} / {targetMin}:00</span>
      </div>
    </div>
  );
}

function DiscountModal({ currentPct, onApply, onClose, requireManagerPin }: {
  currentPct: number; onApply: (pct: number) => void; onClose: () => void; requireManagerPin: boolean;
}) {
  const [pct, setPct] = useState(currentPct);
  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">Apply Discount</div>
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Discount Percentage (%)</label>
          <input 
            type="number" min={0} max={100} 
            value={pct} onChange={e => setPct(Number(e.target.value))} 
            style={{
              width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--c-border)', background: 'var(--c-surface-2)',
              color: 'var(--c-text-primary)', outline: 'none'
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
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
      <div className="modal-content">
        <div className="modal-header">Order Remarks</div>
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <textarea 
            value={text} onChange={e => setText(e.target.value)} 
            maxLength={2000} rows={5} 
            placeholder="Add special instructions or remarks..."
            style={{
              width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--c-border)', background: 'var(--c-surface-2)',
              color: 'var(--c-text-primary)', outline: 'none', resize: 'vertical'
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={() => onApply(text)} className="btn btn-primary">Save Remarks</button>
        </div>
      </div>
    </div>
  );
}
