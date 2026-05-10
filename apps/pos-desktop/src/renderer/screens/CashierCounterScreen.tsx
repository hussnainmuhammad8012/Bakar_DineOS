/**
 * CashierCounterScreen — POS-002 / POS-003
 *
 * Full cashier order-entry view.
 * Identical layout to MainOrderScreen but with:
 *   - Toast system replacing alert()
 *   - VariantPickerModal integration
 *   - OfflineBanner component
 *   - Design token CSS variables throughout
 *
 * Layout (1280×800 baseline):
 *   LEFT  340px — Cart panel
 *   CENTER flex — Menu grid + category tabs
 *   RIGHT  180px — Order meta / SLA
 */
import React, { useState, useCallback, useEffect } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useMenuStore, useTablesStore, useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { ulid } from '@pos/sync-protocol';
import { useToast } from '../hooks/useToast.ts';
import OfflineBanner from '../components/OfflineBanner.tsx';
import HeaderBar from '../components/HeaderBar.tsx';
import FooterBar from '../components/FooterBar.tsx';
import TableStatusBar from '../components/TableStatusBar.tsx';
import TableInquiryModal from '../components/TableInquiryModal.tsx';
import OrderInquiryModal from '../components/OrderInquiryModal.tsx';
import OrderDetailsModal from '../components/OrderDetailsModal.tsx';
import VariantPickerModal, { type MenuItem as VariantMenuItem, type Variant } from '../components/VariantPickerModal.tsx';
import type { SelectedModifier } from '../components/ModifierPickerModal.tsx';
import VoidModal from '../components/VoidModal.tsx';
import CancelModal from '../components/CancelModal.tsx';
import RefundModal from '../components/RefundModal.tsx';
import ManagerElevationModal from '../components/ManagerElevationModal.tsx';
import EditLockBanner from '../components/EditLockBanner.tsx';

const ORDER_TYPES = ['dine_in', 'takeaway', 'delivery', 'advance', 'catering'] as const;
const TYPE_LABELS: Record<string, string> = {
  dine_in: 'Dine-In', takeaway: 'Takeaway', delivery: 'Delivery',
  advance: 'Advance', catering: 'Catering',
};

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;
}

export default function CashierCounterScreen() {
  const { order, addItem, removeItem, updateQty, setOrderType, setDiscount, setRemarks, clear } = useActiveOrderStore();
  const { categories, items, availability } = useMenuStore();
  const { user, can } = useAuthStore();
  const { setOverlay } = useUIStore();
  const { toast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [showTableInquiry, setShowTableInquiry] = useState(false);
  const [showOrderInquiry, setShowOrderInquiry] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [variantItem, setVariantItem] = useState<VariantMenuItem | null>(null);
  const [startTime] = useState(Date.now());

  // Operational workflow modals (Phase 4)
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showElevationModal, setShowElevationModal] = useState(false);
  const [elevationScope, setElevationScope] = useState("");
  const [elevationLabel, setElevationLabel] = useState("");
  const [editLock, setEditLock] = useState<{ order_id: string; holder_name: string; holder_id: string; expires_at: string; is_ours: boolean } | null>(null);

  // Load menu on mount
  useEffect(() => {
    const loadMenu = async () => {
      try {
        const data = await window.pos.invoke('pos:menu:get_for_outlet', { outlet_id: 'OUTLET001' });
        useMenuStore.getState().load(data);
      } catch (err: any) {
        toast(`Menu load failed: ${err.message ?? 'Unknown error'}`, 'error');
      }
    };
    loadMenu();
  }, []);

  const filteredItems = selectedCategory
    ? items.filter((i: any) => i.category_id === selectedCategory)
    : items;

  const availabilityMap = Object.fromEntries(
    availability.map((a: any) => [a.item_id, a.is_available])
  );

  // When item tap: if it has variants open picker, else add directly
  const handleAddItem = useCallback((item: any) => {
    const isAvailable = availabilityMap[item.id] !== false;
    if (!isAvailable) return;

    // Map to VariantMenuItem shape
    const menuItem: VariantMenuItem = {
      id: item.id,
      name: item.name,
      base_price: item.base_price,
      image_url: item.image_url ?? null,
      variants: item.variants ?? [],
      modifier_groups: item.modifier_groups ?? [],
    };

    if (menuItem.variants.length > 0) {
      setVariantItem(menuItem);
    } else if (menuItem.modifier_groups.length > 0) {
      // No variants but has modifiers — open modifier modal directly
      // We treat it as a "single variant" with no size difference
      const syntheticVariant: Variant = {
        id: `${item.id}-default`,
        name: item.name,
        price: item.base_price,
        price_delta: 0,
        is_available: true,
      };
      // Open variant picker which will chain to modifier picker
      setVariantItem({ ...menuItem, variants: [syntheticVariant] });
    } else {
      // Plain item — add directly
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
      toast(`${item.name} added`, 'success');
    }
  }, [addItem, availabilityMap, toast]);

  // After variant+modifier selection resolved
  function handleVariantSelect(variant: Variant, modifiers: SelectedModifier[]) {
    if (!variantItem) return;
    const modPrice = modifiers.reduce((s, m) => s + m.price, 0);
    addItem({
      id: ulid(),
      menu_item_id: variantItem.id,
      variant_id: variant.id,
      name: modifiers.length > 0
        ? `${variantItem.name} (${variant.name}) + ${modifiers.map((m) => m.name).join(', ')}`
        : variant.label
          ? `${variantItem.name} (${variant.label})`
          : variantItem.name,
      qty: 1,
      unit_price: variant.price + modPrice,
      modifiers: modifiers.map((m) => ({ modifier_id: m.modifier_id, name: m.name, price: m.price })),
      special_instructions: null,
    });
    toast(`${variantItem.name} added`, 'success');
    setVariantItem(null);
  }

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
        items: order.items.map((i) => ({
          id: i.id,
          menu_item_id: i.menu_item_id,
          name: i.name,
          variant_id: i.variant_id,
          qty: i.qty,
          unit_price_pkr: i.unit_price,
          subtotal_pkr: i.lineTotal,
          modifiers: i.modifiers.map((m) => ({ modifier_id: m.modifier_id, qty: 1, unit_price_pkr: m.price })),
          special_instructions: i.special_instructions,
        })),
        discount_pct: order.discount_pct,
        gst_pct: order.gst_pct,
        service_charge_pct: order.service_charge_pct,
        remarks: order.remarks,
      });
      const printRes = await window.pos.invoke('pos:order:print_kitchen', { order_id: id });
      if (!printRes.success) {
        toast(`Order saved — Printer error: ${printRes.error}`, 'warning');
      } else {
        toast('Order saved & sent to kitchen', 'success');
      }
      return id;
    } catch (err: any) {
      toast(`Save failed: ${err.message ?? 'Unknown error'}`, 'error');
      throw err;
    }
  }, [order, toast]);

  const handlePay = async () => {
    if (order.items.length === 0) return;
    try {
      if (!order.id) await handleSave();
      setOverlay('payment');
    } catch {
      toast('Failed to initialize payment', 'error');
    }
  };

  const handleHold = async () => {
    if (!order.id) await handleSave();
    try {
      await window.pos.invoke('pos:order:hold', { order_id: order.id! });
      clear();
      setOverlay('hold_orders');
    } catch (err: any) {
      toast(`Hold failed: ${err.message}`, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--c-bg)', fontFamily: 'var(--font-sans)' }}>
      <OfflineBanner />
      <HeaderBar
        onTableView={() => setShowTableInquiry(true)}
        onOrderInquiry={() => setShowOrderInquiry(true)}
        onSearch={(q) => setSearchQuery(q)}
      />
      <TableStatusBar />

      {/* Sync status banner (DOM-updated by App.tsx for performance) */}
      <div id="sync-status-banner" className="sync-banner" />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── LEFT: Cart ───────────────────────────────────────────────── */}
        <div style={{ width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column', background: 'var(--c-surface, #1A1D27)', borderRight: '1px solid var(--c-border, #2E3347)' }}>
          {/* Cart header */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--c-border, #2E3347)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, fontSize: 'var(--fs-md, 17px)', color: 'var(--c-text-primary, #F0F2F8)' }}>
              🛒 Current Order
            </span>
            <OrderTypePill value={order.order_type} onChange={setOrderType} />
          </div>

          {/* Cart items */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
            {order.items.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted, #8891AA)', gap: 12 }}>
                <span style={{ fontSize: 48 }}>🛒</span>
                <p style={{ margin: 0, fontSize: 'var(--fs-sm, 13px)' }}>Tap items to add them</p>
              </div>
            ) : (
              order.items.map((item) => (
                <CartLine
                  key={item.id}
                  item={item}
                  onRemove={() => removeItem(item.id)}
                  onQtyChange={(qty) => qty <= 0 ? removeItem(item.id) : updateQty(item.id, qty)}
                />
              ))
            )}
          </div>

          {/* Totals */}
          <div style={{ padding: '12px 16px', borderTop: '1px solid var(--c-border, #2E3347)', background: 'var(--c-surface-2, #22263A)' }}>
            <TotalRow label="Subtotal" value={fmt(order.subtotal)} />
            {order.discount_pct > 0 && (
              <TotalRow label={`Discount (${order.discount_pct}%)`} value={`-${fmt(order.discountAmount)}`} accent="var(--c-status-open, #22C55E)" />
            )}
            <TotalRow label={`GST (${order.gst_pct}%)`} value={fmt(order.gstAmount)} />
            {order.service_charge_pct > 0 && (
              <TotalRow label={`Service (${order.service_charge_pct}%)`} value={fmt(order.serviceChargeAmount)} />
            )}
            <div style={{ borderTop: '1px solid var(--c-border, #2E3347)', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)' }}>Total</span>
              <span className="price-grand" style={{ fontSize: 'var(--fs-xl, 24px)' }}>{fmt(order.total)}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <ActionBtn
                label="HOLD"
                disabled={order.items.length === 0}
                onClick={handleHold}
                style={{ flex: 1, background: 'var(--c-action-neutral, #2E3347)', color: 'var(--c-text-primary, #F0F2F8)', border: '1px solid var(--c-border, #2E3347)' }}
              />
              <ActionBtn
                label="SAVE & KOT"
                disabled={order.items.length === 0}
                onClick={handleSave}
                style={{ flex: 1, background: 'var(--c-action-neutral, #2E3347)', color: 'var(--c-text-primary, #F0F2F8)', border: '1px solid var(--c-border, #2E3347)' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <ActionBtn
                label="DISCOUNT"
                onClick={() => setShowDiscountModal(true)}
                style={{ flex: 1, background: 'var(--c-action-neutral, #2E3347)', color: 'var(--c-text-primary, #F0F2F8)', border: '1px solid var(--c-border, #2E3347)', fontSize: 13 }}
              />
              <ActionBtn
                label="REMARKS"
                onClick={() => setShowRemarksModal(true)}
                style={{ flex: 1, background: 'var(--c-action-neutral, #2E3347)', color: 'var(--c-text-primary, #F0F2F8)', border: '1px solid var(--c-border, #2E3347)', fontSize: 13 }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <ActionBtn
                label="🗑️ VOID"
                disabled={!order.id}
                onClick={() => setShowVoidModal(true)}
                style={{ flex: 1, background: 'var(--c-status-error-bg, rgba(220,38,38,0.12))', color: 'var(--c-status-error, #DC2626)', border: '1px solid var(--c-status-error, #DC2626)', fontSize: 13 }}
              />
              <ActionBtn
                label="❌ CANCEL"
                disabled={!order.id}
                onClick={() => setShowCancelModal(true)}
                style={{ flex: 1, background: 'var(--c-status-busy-bg, rgba(245,158,11,0.12))', color: 'var(--c-status-busy, #F59E0B)', border: '1px solid var(--c-status-busy, #F59E0B)', fontSize: 13 }}
              />
              <ActionBtn
                label="↩️ REFUND"
                disabled={!order.id}
                onClick={() => setShowRefundModal(true)}
                style={{ flex: 1, background: 'var(--c-action-info-bg, rgba(79,110,247,0.12))', color: 'var(--c-action-info, #4F6EF7)', border: '1px solid var(--c-action-info, #4F6EF7)', fontSize: 13 }}
              />
            </div>
            <ActionBtn
              label="💳 PAY"
              disabled={order.items.length === 0}
              onClick={handlePay}
              style={{ background: 'var(--c-action-primary, #1F7A4D)', color: '#fff', minHeight: 'var(--touch-primary, 72px)', fontSize: 'var(--fs-lg, 20px)', fontWeight: 900 }}
            />
          </div>
        </div>

        {/* ── CENTER: Menu Grid ────────────────────────────────────────── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Category tabs */}
          <div style={{ display: 'flex', gap: 4, padding: '8px 12px', overflowX: 'auto', borderBottom: '1px solid var(--c-border, #2E3347)', flexShrink: 0 }}>
            <CategoryTab active={!selectedCategory} label="📋 All" onClick={() => setSelectedCategory(null)} />
            {(categories as any[]).filter((c: any) => c.is_active !== false).map((cat: any) => (
              <CategoryTab
                key={cat.id}
                active={selectedCategory === cat.id}
                label={cat.name}
                onClick={() => setSelectedCategory(cat.id)}
              />
            ))}
          </div>

          {/* Item count bar */}
          {selectedCategory && (
            <div style={{ padding: '6px 16px', background: 'rgba(31,122,77,0.06)', borderBottom: '1px solid var(--c-border, #2E3347)', fontSize: 'var(--fs-xs, 11px)', color: 'var(--c-text-muted, #8891AA)', fontWeight: 600, flexShrink: 0 }}>
              {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''} in {(categories as any[]).find((c: any) => c.id === selectedCategory)?.name ?? 'category'}
            </div>
          )}

          {/* Items grid */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {filteredItems.length === 0 ? (
              <EmptyState icon="🔍" message="No items in this category" />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
                {(filteredItems as any[]).map((item: any) => (
                  <ProductTile
                    key={item.id}
                    item={item}
                    isAvailable={availabilityMap[item.id] !== false}
                    onClick={() => handleAddItem(item)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Meta / SLA ───────────────────────────────────────── */}
        <div style={{ width: 180, flexShrink: 0, background: 'var(--c-surface, #1A1D27)', borderLeft: '1px solid var(--c-border, #2E3347)', padding: 12, display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
          <MetaField label="Type">
            <select
              value={order.order_type}
              onChange={(e) => setOrderType(e.target.value as any)}
              style={{ width: '100%', background: 'var(--c-surface-2, #22263A)', color: 'var(--c-text-primary, #F0F2F8)', border: '1px solid var(--c-border, #2E3347)', borderRadius: 8, padding: '6px 8px', fontSize: 13 }}
            >
              {ORDER_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
          </MetaField>
          <MetaField label="SLA">
            <SlaTimer startTime={startTime} orderType={order.order_type} />
          </MetaField>
          {user && (
            <MetaField label="Cashier">
              <span style={{ fontSize: 'var(--fs-xs, 11px)', color: 'var(--c-text-secondary, #C5CAD8)', wordBreak: 'break-word' }}>
                {user.display_name ?? user.full_name.split(' ')[0]}
              </span>
            </MetaField>
          )}
          <MetaField label="Items">
            <span style={{ fontSize: 'var(--fs-lg, 20px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)' }}>
              {order.items.reduce((s, i) => s + i.qty, 0)}
            </span>
          </MetaField>

          {/* Navigation shortcuts */}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <NavBtn label="📋 Hold Orders" onClick={() => setOverlay('hold_orders')} />
            <NavBtn label="🔍 Bill Inquiry" onClick={() => setOverlay('bill_inquiry')} />
            <NavBtn label="🔐 Close Shift" onClick={() => setOverlay('shift_close')} />
          </div>
        </div>
      </div>

      {/* ── Modals ──────────────────────────────────────────────────── */}
      {variantItem && (
        <VariantPickerModal
          item={variantItem}
          onSelect={handleVariantSelect}
          onClose={() => setVariantItem(null)}
        />
      )}

      {showDiscountModal && (
        <DiscountModal
          currentPct={order.discount_pct}
          onApply={(pct) => { setDiscount(pct); setShowDiscountModal(false); toast(`Discount ${pct}% applied`, 'info'); }}
          onClose={() => setShowDiscountModal(false)}
        />
      )}

      {showRemarksModal && (
        <RemarksModal
          current={order.remarks ?? ''}
          onApply={(r) => { setRemarks(r); setShowRemarksModal(false); toast('Remarks saved', 'success'); }}
          onClose={() => setShowRemarksModal(false)}
        />
      )}

      {/* ── Modals (MISSING_FEATURES_REGISTER §3.2) ───────────────────── */}
      {showTableInquiry && (
        <TableInquiryModal
          onSelectTable={(tableId) => { toast(`Table ${tableId} selected`, 'success'); }}
          onClose={() => setShowTableInquiry(false)}
        />
      )}
      {showOrderInquiry && (
        <OrderInquiryModal
          onSelectOrder={() => setShowOrderDetails(true)}
          onClose={() => setShowOrderInquiry(false)}
        />
      )}
      {showOrderDetails && (
        <OrderDetailsModal
          onPrint={() => toast('Print sent to kitchen', 'success')}
          onClose={() => setShowOrderDetails(false)}
        />
      )}

      {/* ── Phase 4 Operational Workflow Modals ─────────────────────── */}
      <EditLockBanner lock={editLock} onRequestTakeover={() => toast('Takeover requested', 'info')} />

      {showVoidModal && order.id && (
        <VoidModal
          orderId={order.id}
          orderTotal={order.total}
          items={order.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, line_total: i.lineTotal }))}
          onVoid={(reason) => { toast(`Order voided: ${reason}`, 'success'); clear(); }}
          onClose={() => setShowVoidModal(false)}
        />
      )}

      {showCancelModal && order.id && (
        <CancelModal
          orderId={order.id}
          orderTotal={order.total}
          items={order.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, line_total: i.lineTotal, kitchen_status: 'pending' as const }))}
          onCancel={(reason, itemIds) => { toast(`Order cancelled: ${reason} (${itemIds.length} items)`, 'success'); clear(); }}
          onClose={() => setShowCancelModal(false)}
        />
      )}

      {showRefundModal && order.id && (
        <RefundModal
          orderId={order.id}
          orderTotal={order.total}
          items={order.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, line_total: i.lineTotal }))}
          originalTenders={[{ method: 'cash', amount: order.total }]}
          onRefund={(reason, refundTenders) => { toast(`Refund processed: ${reason} · ${fmt(refundTenders.reduce((s, t) => s + t.amount, 0))}`, 'success'); clear(); }}
          onClose={() => setShowRefundModal(false)}
        />
      )}

      {showElevationModal && (
        <ManagerElevationModal
          scope={elevationScope}
          actionLabel={elevationLabel}
          onSuccess={(token) => toast(`Elevation token acquired: ${token.slice(0, 8)}…`, 'success')}
          onClose={() => setShowElevationModal(false)}
        />
      )}

      <FooterBar shiftLabel="Morning Shift" totalBills={176} />
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function OrderTypePill({ value, onChange }: { value: string; onChange: (t: any) => void }) {
  const colors: Record<string, string> = {
    dine_in: '#22C55E', takeaway: '#F59E0B', delivery: '#0EA5E9',
    advance: '#C49A2A', catering: '#A78BFA',
  };
  return (
    <span
      style={{
        fontSize: 11, fontWeight: 700, padding: '2px 8px',
        borderRadius: 'var(--radius-pill, 999px)',
        background: `${colors[value] ?? '#999'}22`,
        color: colors[value] ?? 'var(--c-text-muted)',
        border: `1px solid ${colors[value] ?? '#999'}44`,
        cursor: 'default',
      }}
    >
      {TYPE_LABELS[value] ?? value}
    </span>
  );
}

function TotalRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
      <span style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)' }}>{label}</span>
      <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: accent ?? 'var(--c-text-primary, #F0F2F8)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

function CartLine({ item, onRemove, onQtyChange }: {
  item: { id: string; name: string; qty: number; unit_price: number; lineTotal: number };
  onRemove: () => void;
  onQtyChange: (qty: number) => void;
}) {
  return (
    <div
      style={{
        padding: '8px 12px',
        borderBottom: '1px solid var(--c-divider, rgba(255,255,255,0.05))',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: 'var(--c-text-primary, #F0F2F8)', flex: 1, lineHeight: 1.3 }}>
          {item.name}
        </span>
        <button
          onClick={onRemove}
          aria-label="Remove item"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--c-text-disabled, #5A6175)', fontSize: 16, padding: '0 0 0 4px', flexShrink: 0, lineHeight: 1 }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--c-status-error, #DC2626)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--c-text-disabled, #5A6175)')}
        >
          ×
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <QtyBtn onClick={() => onQtyChange(item.qty - 1)} label="−" />
          <span style={{ minWidth: 28, textAlign: 'center', fontSize: 'var(--fs-sm, 13px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)' }}>
            {item.qty}
          </span>
          <QtyBtn onClick={() => onQtyChange(item.qty + 1)} label="+" />
        </div>
        <span style={{ fontSize: 'var(--fs-xs, 11px)', color: 'var(--c-text-muted, #8891AA)', flex: 1 }}>
          @{fmt(item.unit_price)}
        </span>
        <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 700, color: 'var(--c-action-money, #C49A2A)', fontVariantNumeric: 'tabular-nums' }}>
          {fmt(item.lineTotal)}
        </span>
      </div>
    </div>
  );
}

function QtyBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 28, height: 28, borderRadius: 6,
        background: 'var(--c-surface-3, #2A2F45)',
        color: 'var(--c-text-primary, #F0F2F8)',
        border: '1px solid var(--c-border, #2E3347)',
        cursor: 'pointer', fontWeight: 700, fontSize: 16, lineHeight: 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      {label}
    </button>
  );
}

function CategoryTab({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        whiteSpace: 'nowrap', padding: '6px 14px',
        minHeight: 36, borderRadius: 'var(--radius-pill, 999px)',
        border: active ? '1px solid var(--c-action-primary, #1F7A4D)' : '1px solid var(--c-border, #2E3347)',
        background: active ? 'rgba(31,122,77,0.15)' : 'var(--c-surface-2, #22263A)',
        color: active ? 'var(--c-action-primary, #1F7A4D)' : 'var(--c-text-secondary, #C5CAD8)',
        fontSize: 'var(--fs-sm, 13px)', fontWeight: active ? 700 : 500,
        cursor: 'pointer', flexShrink: 0,
        transition: 'all var(--motion-fast, 100ms)',
      }}
    >
      {label}
    </button>
  );
}

function ProductTile({ item, isAvailable, onClick }: { item: any; isAvailable: boolean; onClick: () => void }) {
  const hasVariants = (item.variants?.length ?? 0) > 0;
  return (
    <button
      onClick={onClick}
      disabled={!isAvailable}
      style={{
        display: 'flex', flexDirection: 'column',
        padding: 10, minHeight: 'var(--touch-primary, 72px)',
        borderRadius: 'var(--radius-md, 12px)',
        background: isAvailable ? 'var(--c-surface-2, #22263A)' : 'var(--c-surface-3, #2A2F45)',
        border: '1px solid var(--c-border, #2E3347)',
        cursor: isAvailable ? 'pointer' : 'not-allowed',
        opacity: isAvailable ? 1 : 0.5,
        position: 'relative', overflow: 'hidden', textAlign: 'left',
        transition: 'all var(--motion-fast, 100ms)',
      }}
      onMouseEnter={(e) => { if (isAvailable) (e.currentTarget as HTMLElement).style.borderColor = 'var(--c-action-primary, #1F7A4D)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--c-border, #2E3347)'; }}
      onMouseDown={(e) => { if (isAvailable) (e.currentTarget as HTMLElement).style.transform = 'scale(0.97)'; }}
      onMouseUp={(e) => { (e.currentTarget as HTMLElement).style.transform = 'none'; }}
    >
      {item.image_url && (
        <img src={item.image_url} alt={item.name} style={{ width: '100%', height: 60, objectFit: 'cover', borderRadius: 6, marginBottom: 6 }} />
      )}
      {!isAvailable && (
        <span style={{ position: 'absolute', top: 6, right: 6, background: 'var(--c-status-error, #DC2626)', color: '#fff', fontSize: 10, fontWeight: 700, padding: '1px 5px', borderRadius: 4 }}>
          86
        </span>
      )}
      {hasVariants && (
        <span style={{ position: 'absolute', top: 6, left: 6, background: 'rgba(14,165,233,0.15)', color: 'var(--c-status-print, #0EA5E9)', fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 4, border: '1px solid rgba(14,165,233,0.3)' }}>
          SIZES
        </span>
      )}
      <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: 'var(--c-text-primary, #F0F2F8)', flex: 1, lineHeight: 1.3 }}>
        {item.name}
      </span>
      <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 700, color: 'var(--c-action-money, #C49A2A)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
        {fmt(item.base_price)}
      </span>
    </button>
  );
}

function ActionBtn({ label, onClick, disabled, style }: {
  label: string; onClick: () => void; disabled?: boolean; style?: React.CSSProperties;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        minHeight: 'var(--touch-target, 60px)', borderRadius: 'var(--radius-md, 12px)',
        fontWeight: 700, fontSize: 'var(--fs-sm, 13px)', cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1, border: 'none', fontFamily: 'inherit',
        transition: 'all var(--motion-fast, 100ms)', letterSpacing: '0.3px',
        ...style,
      }}
    >
      {label}
    </button>
  );
}

function MetaField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--c-text-disabled, #5A6175)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
      {children}
    </div>
  );
}

function NavBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 10px', borderRadius: 'var(--radius-sm, 8px)',
        background: 'var(--c-surface-2, #22263A)',
        border: '1px solid var(--c-border, #2E3347)',
        color: 'var(--c-text-secondary, #C5CAD8)',
        fontSize: 'var(--fs-xs, 11px)', fontWeight: 500,
        cursor: 'pointer', textAlign: 'left', width: '100%',
        minHeight: 36,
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
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48, color: 'var(--c-text-muted, #8891AA)', gap: 12 }}>
      <span style={{ fontSize: 48 }}>{icon}</span>
      <p style={{ margin: 0, fontSize: 'var(--fs-sm, 13px)' }}>{message}</p>
    </div>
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
  const color = pct >= 100 ? 'var(--c-status-error, #DC2626)' : pct >= 80 ? 'var(--c-status-busy, #F59E0B)' : 'var(--c-status-open, #22C55E)';

  return (
    <span style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}>
      {elapsed}m / {targetMin}m
    </span>
  );
}

function DiscountModal({ currentPct, onApply, onClose }: {
  currentPct: number; onApply: (pct: number) => void; onClose: () => void;
}) {
  const [pct, setPct] = useState(currentPct);
  const presets = [5, 10, 15, 20, 25];
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: 'var(--c-surface, #1A1D27)', border: '1px solid var(--c-border, #2E3347)', borderRadius: 'var(--radius-xl, 20px)', boxShadow: 'var(--shadow-modal)', padding: 24, width: 360 }}>
        <h3 style={{ margin: '0 0 16px', color: 'var(--c-text-primary, #F0F2F8)' }}>Apply Discount</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {presets.map((p) => (
            <button key={p} onClick={() => setPct(p)} style={{ padding: '6px 14px', borderRadius: 20, background: pct === p ? 'var(--c-action-primary, #1F7A4D)' : 'var(--c-surface-2, #22263A)', color: pct === p ? '#fff' : 'var(--c-text-primary)', border: `1px solid ${pct === p ? 'var(--c-action-primary)' : 'var(--c-border)'}`, cursor: 'pointer', fontWeight: 600 }}>
              {p}%
            </button>
          ))}
        </div>
        <input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))}
          style={{ width: '100%', padding: '10px 12px', borderRadius: 8, background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)', fontSize: 'var(--fs-md)', marginBottom: 16, fontVariantNumeric: 'tabular-nums' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, minHeight: 48, borderRadius: 10, background: 'var(--c-action-neutral)', color: 'var(--c-action-neutral-fg)', border: '1px solid var(--c-border)', cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
          <button onClick={() => onApply(pct)} style={{ flex: 1, minHeight: 48, borderRadius: 10, background: 'var(--c-action-primary)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Apply {pct}%</button>
        </div>
      </div>
    </div>
  );
}

function RemarksModal({ current, onApply, onClose }: { current: string; onApply: (r: string) => void; onClose: () => void }) {
  const [text, setText] = useState(current);
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: 'var(--c-surface, #1A1D27)', border: '1px solid var(--c-border, #2E3347)', borderRadius: 'var(--radius-xl, 20px)', boxShadow: 'var(--shadow-modal)', padding: 24, width: 400 }}>
        <h3 style={{ margin: '0 0 12px', color: 'var(--c-text-primary, #F0F2F8)' }}>Order Remarks</h3>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={5}
          style={{ width: '100%', padding: '10px 12px', borderRadius: 8, background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)', fontSize: 'var(--fs-sm)', resize: 'vertical', marginBottom: 16, fontFamily: 'inherit' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, minHeight: 48, borderRadius: 10, background: 'var(--c-action-neutral)', color: 'var(--c-action-neutral-fg)', border: '1px solid var(--c-border)', cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
          <button onClick={() => onApply(text)} style={{ flex: 1, minHeight: 48, borderRadius: 10, background: 'var(--c-action-primary)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Save</button>
        </div>
      </div>
    </div>
  );
}
