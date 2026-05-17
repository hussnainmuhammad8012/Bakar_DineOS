import React, { useState, useCallback, useEffect } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useMenuStore, useUIStore } from '../stores/index.ts';
import { ulid } from '@pos/sync-protocol';
import { useToast } from '../hooks/useToast.ts';
import HeaderBar from '../components/HeaderBar.tsx';
import FooterBar from '../components/FooterBar.tsx';
import TableInquiryModal from '../components/TableInquiryModal.tsx';
import OrderInquiryModal, { type Order as InquiryOrder } from '../components/OrderInquiryModal.tsx';
import OrderDetailsModal, { type OrderDetails } from '../components/OrderDetailsModal.tsx';
import ModifierPickerModal, { type SelectedModifier } from '../components/ModifierPickerModal.tsx';
import DiscountModal from '../components/DiscountModal.tsx';
import RemarksModal from '../components/RemarksModal.tsx';
import { ShoppingCart, Trash2, Plus, SlidersHorizontal, UtensilsCrossed, Package, Truck, LayoutGrid, Star } from 'lucide-react';

const ORDER_TYPES = [
  { id: 'dine_in',   label: 'Dine In',   Icon: UtensilsCrossed },
  { id: 'takeaway',  label: 'Takeaway',  Icon: Package },
  { id: 'delivery',  label: 'Delivery',  Icon: Truck },
] as const;

function fmt(n: number) { return `$${n.toFixed(2)}`; }

export default function CashierCounterScreen() {
  const { order, addItem, removeItem, updateQty, setOrderType, setDiscount, setRemarks, clear } = useActiveOrderStore();
  const { categories, items, availability } = useMenuStore();
  const { setOverlay } = useUIStore();
  const { toast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'order' | 'customer'>('order');
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showTableInquiry, setShowTableInquiry] = useState(false);
  const [showOrderInquiry, setShowOrderInquiry] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<OrderDetails | null>(null);
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingMods, setPendingMods] = useState<{ item: any; variantId: string | null; variantName: string; price: number } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await window.pos.invoke('pos:menu:get_for_outlet', { outlet_id: 'OUTLET001' });
        useMenuStore.getState().load(data);
      } catch { toast('Menu load failed', 'error'); }
    })();
  }, []);

  const avail = Object.fromEntries(availability.map((a: any) => [a.item_id, a.is_available]));
  const quickItems: any[] = items.filter((i: any) => i.is_quick_item).slice(0, 5);

  const filteredItems: any[] = items
    .filter((i: any) => !selectedCategory || i.category_id === selectedCategory)
    .filter((i: any) => !searchQuery.trim() || (i.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()));

  const addToOrder = useCallback((item: any, variant?: any) => {
    if (avail[item.id] === false) return;
    const vId = variant?.id ?? null;
    const vName = variant?.name ?? item.name;
    const vPrice = variant?.price ?? item.base_price;
    if (item.modifier_groups?.length > 0) {
      setPendingMods({ item, variantId: vId, variantName: vName, price: vPrice });
    } else {
      addItem({ id: ulid(), menu_item_id: item.id, variant_id: vId, name: vName, qty: 1, unit_price: vPrice, modifiers: [], special_instructions: null });
    }
  }, [addItem, avail]);

  function handleModsDone(mods: SelectedModifier[]) {
    if (!pendingMods) return;
    const { item, variantId, variantName, price } = pendingMods;
    const extra = mods.reduce((s, m) => s + m.price, 0);
    addItem({ id: ulid(), menu_item_id: item.id, variant_id: variantId, name: mods.length > 0 ? `${variantName} + Mods` : variantName, qty: 1, unit_price: price + extra, modifiers: mods.map(m => ({ modifier_id: m.modifier_id, name: m.name, price: m.price })), special_instructions: null });
    setPendingMods(null);
  }

  const handleSave = async () => {
    if (!order.items.length) return;
    try {
      const id = order.id ?? ulid();
      useActiveOrderStore.getState().setOrderId(id);
      await window.pos.invoke('pos:order:create', { id, outlet_id: order.outlet_id, business_day_id: order.business_day_id, register_id: order.register_id, order_type: order.order_type, table_id: order.table_id, waiter_user_id: order.waiter_user_id, customer_id: order.customer_id, platform_pricing: order.platform_pricing, menu_version_id: order.menu_version_id || 'v1', items: order.items.map(i => ({ id: i.id, menu_item_id: i.menu_item_id, name: i.name, variant_id: i.variant_id, qty: i.qty, unit_price_pkr: i.unit_price, subtotal_pkr: i.lineTotal, modifiers: i.modifiers.map(m => ({ modifier_id: m.modifier_id, qty: 1, unit_price_pkr: m.price })), special_instructions: i.special_instructions })), discount_pct: order.discount_pct, gst_pct: order.gst_pct, service_charge_pct: order.service_charge_pct, remarks: order.remarks });
      toast('Order sent to kitchen', 'success');
      clear();
    } catch { toast('Save failed', 'error'); }
  };

  return (
    <div className="app-root">
      <HeaderBar onTableView={() => setShowTableInquiry(true)} onOrderInquiry={() => setShowOrderInquiry(true)} onSearch={setSearchQuery} />

      <div className="cc-layout">
        {/* ── LEFT PANEL ── */}
        <div className="cc-order-panel">
          {/* Tabs */}
          <div className="cc-tabs">
            <button className={`cc-tab${activeTab === 'order' ? ' active' : ''}`} onClick={() => setActiveTab('order')}>Order List</button>
            <button className={`cc-tab${activeTab === 'customer' ? ' active' : ''}`} onClick={() => setActiveTab('customer')}>Customer</button>
          </div>

          {/* Scrollable body */}
          <div className="cc-order-body">
            {/* Order Type */}
            <div className="cc-section">
              <div className="cc-label">Order Type</div>
              <div className="cc-order-types">
                {ORDER_TYPES.map(t => (
                  <button key={t.id} className={`cc-type-btn${order.order_type === t.id ? ' active' : ''}`} onClick={() => setOrderType(t.id as any)}>
                    <t.Icon size={11} /> {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="cc-section">
              <div className="cc-label">Table</div>
              <div className="cc-table-row">
                <div className="cc-table-select">
                  <LayoutGrid size={11} color="var(--c-text-muted)" />
                  <select value={order.table_id ?? ''} onChange={e => useActiveOrderStore.getState().setTable(e.target.value)}>
                    <option value="">Select Table</option>
                    <option value="TBL-08">Table 08</option>
                    <option value="TBL-12">Table 12</option>
                  </select>
                </div>
                <div className="cc-seats-badge">4 Seats</div>
              </div>
            </div>

            {/* Items list */}
            <div className="cc-section cc-section-grow">
              <div className="cc-items-header">
                <span style={{ flex: 1 }}>Item</span>
                <span className="cc-col-qty">Qty</span>
                <span className="cc-col-price">Price</span>
                <span className="cc-col-total">Total</span>
              </div>
              <div className="cc-items-body">
                {order.items.length === 0 ? (
                  <div className="cc-empty">No items yet.</div>
                ) : (
                  order.items.map(item => (
                    <div key={item.id} className="cc-item-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="cc-item-name">{item.name}</div>
                        {item.modifiers.length > 0 && <div className="cc-item-mods">+ {item.modifiers.map(m => m.name).join(', ')}</div>}
                      </div>
                      <div className="cc-col-qty">
                        <div className="cc-qty-ctrl">
                          <button onClick={() => updateQty(item.id, item.qty - 1)}>-</button>
                          <span>{item.qty}</span>
                          <button onClick={() => updateQty(item.id, item.qty + 1)}>+</button>
                        </div>
                      </div>
                      <div className="cc-col-price">${item.unit_price.toFixed(2)}</div>
                      <div className="cc-col-total">
                        <span>${item.lineTotal.toFixed(2)}</span>
                        <button className="cc-remove" onClick={() => removeItem(item.id)}><Trash2 size={10} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <button className="cc-add-note" onClick={() => setShowRemarksModal(true)}><Plus size={11} /> Add Note{order.remarks && <span style={{ marginLeft: 4, color: 'var(--c-primary)', fontSize: 9 }}>●</span>}</button>
            </div>
          </div>

          {/* Summary + CTA */}
          <div className="cc-summary">
            <div className="cc-summary-row"><span>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
            <div className="cc-summary-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                Discount
                <span className="cc-discount-input">
                  <input type="number" min={0} max={100} value={order.discount_pct || ''} placeholder="0" onChange={e => setDiscount(Number(e.target.value))} />
                  <span>%</span>
                </span>
              </span>
              <span className="cc-green">-{fmt(order.discountAmount)}</span>
            </div>
            <div className="cc-summary-row"><span>GST ({order.gst_pct}%)</span><span>{fmt(order.gstAmount)}</span></div>
            <div className="cc-total-row"><span>Total Bill</span><span className="cc-green cc-total-amt">{fmt(order.total)}</span></div>

            <button className="cc-place-order" disabled={!order.items.length} onClick={() => setOverlay('payment')}>
              <ShoppingCart size={13} /> PLACE ORDER
            </button>

            {/* Table status strip */}
            <div className="cc-status-strip">
              <div className="cc-status-chip cc-status-avail"><span>Available</span><strong>12</strong></div>
              <div className="cc-status-chip cc-status-occ"><span>Occupied</span><strong>05</strong></div>
              <div className="cc-status-chip cc-status-unpaid"><span>Unpaid</span><strong>02</strong></div>
              <div className="cc-status-chip cc-status-res"><span>Reserved</span><strong>01</strong></div>
            </div>
          </div>
        </div>

        {/* ── CENTER PANEL ── */}
        <div className="cc-product-panel">
          {/* Quick Items */}
          <div className="cc-quick">
            <div className="cc-quick-header">
              <Star size={11} fill="var(--c-warning)" color="var(--c-warning)" />
              <span>Quick Items</span>
            </div>
            <div className="cc-quick-items">
              {quickItems.map(item => (
                <button key={item.id} className="cc-quick-card" onClick={() => addToOrder(item)} disabled={avail[item.id] === false}>
                  <span className="cc-quick-name">{item.name}</span>
                  <span className="cc-quick-price">{fmt(item.base_price)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Category tabs */}
          <div className="cc-cats">
            <div className="cc-cats-scroll">
              {(categories as any[]).map((cat: any) => (
                <button key={cat.id} className={`cc-cat${selectedCategory === cat.id ? ' active' : ''}`} onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}>
                  {cat.name}
                </button>
              ))}
            </div>
            <button
              className="cc-filter-btn"
              onClick={() => setSelectedCategory(null)}
              style={{ color: selectedCategory ? 'var(--c-primary)' : 'var(--c-text-muted)' }}
            >
              <SlidersHorizontal size={11} /> Filter{selectedCategory && <span style={{ marginLeft: 3, fontSize: 9 }}>●</span>}
            </button>
          </div>

          {/* Active cat label */}
          {selectedCategory && (
            <div className="cc-cat-label">
              {(categories as any[]).find((c: any) => c.id === selectedCategory)?.name}
            </div>
          )}

          {/* Product grid */}
          <div className="cc-grid">
            {filteredItems.map((item: any) => {
              const variants: any[] = item.variants ?? [];
              const unavail = avail[item.id] === false;
              return (
                <div key={item.id} className={`cc-card${unavail ? ' unavailable' : ''}`}>
                  <div className="cc-card-name">{item.name}</div>
                  {variants.length > 0 ? (
                    <div className="cc-card-sizes">
                      {variants.map((v: any) => (
                        <button key={v.id} className="cc-size-btn" onClick={() => addToOrder(item, v)} disabled={unavail}>
                          {v.label ?? v.name.slice(0, 2)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div style={{ flex: 1 }} />
                  )}
                  <div className="cc-card-price">{fmt(item.base_price)}</div>
                  {variants.length === 0 && (
                    <button className="cc-card-overlay" onClick={() => addToOrder(item)} disabled={unavail} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <FooterBar shiftLabel="Morning Shift" totalBills={176} />

      {/* Modals */}
      {pendingMods && <ModifierPickerModal modifierGroups={pendingMods.item.modifier_groups} onConfirm={handleModsDone} onClose={() => setPendingMods(null)} />}
      {showDiscountModal && <DiscountModal currentPct={order.discount_pct} onApply={pct => { setDiscount(pct); setShowDiscountModal(false); }} onClose={() => setShowDiscountModal(false)} />}
      {showOrderInquiry && (
        <OrderInquiryModal
          onSelectOrder={(o: InquiryOrder) => {
            setSelectedOrderDetails({
              order_no: o.order_no,
              type: o.order_type,
              ...(o.table_name    != null && { table:    o.table_name }),
              ...(o.customer_name != null && { customer: o.customer_name }),
              date_time: o.time,
              status: o.status,
              items: [],
              subtotal: o.amount / 100,
              gst: 0,
              total: o.amount / 100,
            });
          }}
          onClose={() => setShowOrderInquiry(false)}
        />
      )}
      {selectedOrderDetails && (
        <OrderDetailsModal
          order={selectedOrderDetails}
          onPrint={() => window.print?.()}
          onClose={() => setSelectedOrderDetails(null)}
        />
      )}
      {showTableInquiry && <TableInquiryModal onSelectTable={() => {}} onClose={() => setShowTableInquiry(false)} />}
      {showRemarksModal && <RemarksModal current={order.remarks ?? ''} onApply={(r) => { setRemarks(r); setShowRemarksModal(false); }} onClose={() => setShowRemarksModal(false)} />}
    </div>
  );
}
