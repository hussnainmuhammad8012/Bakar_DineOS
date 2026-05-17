import React from "react";
import { Printer, X, ClipboardList } from "lucide-react";

export interface OrderItem {
  name: string;
  variant?: string;
  qty: number;
  unit_price: number;
  total: number;
}

export interface OrderDetails {
  order_no: string;
  type: string;
  table?: string;
  customer?: string;
  date_time: string;
  status: string;
  items: OrderItem[];
  subtotal: number;
  discount_pct?: number;
  discount_amount?: number;
  gst_pct?: number;
  gst: number;
  total: number;
}

interface OrderDetailsModalProps {
  order?: OrderDetails;
  onPrint?: () => void;
  onClose: () => void;
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  Completed:  { bg: "var(--c-success-bg)", color: "var(--c-success)" },
  completed:  { bg: "var(--c-success-bg)", color: "var(--c-success)" },
  Cancelled:  { bg: "var(--c-danger-bg)",  color: "var(--c-danger)" },
  cancelled:  { bg: "var(--c-danger-bg)",  color: "var(--c-danger)" },
  Open:       { bg: "var(--c-warning-bg)", color: "var(--c-warning)" },
  open:       { bg: "var(--c-warning-bg)", color: "var(--c-warning)" },
  on_the_way: { bg: "var(--c-info-bg)",    color: "var(--c-info)" },
};

const DEMO_ORDER: OrderDetails = {
  order_no: "ORD-176", type: "Dine In", table: "Table 08", customer: "Walk-in Customer",
  date_time: "09 Apr 2026, 09:41 PM", status: "Completed",
  items: [
    { name: "Chicken Tikka Pizza", variant: "Regular - Extra Cheese", qty: 1, unit_price: 12.99, total: 12.99 },
    { name: "Garlic Bread (2pcs)", qty: 1, unit_price: 4.49, total: 4.49 },
    { name: "Coca Cola (Can)", qty: 2, unit_price: 2.49, total: 4.98 },
    { name: "Cheesy Nachos", qty: 1, unit_price: 6.49, total: 6.49 },
  ],
  subtotal: 28.95, discount_pct: 10, discount_amount: 2.90, gst_pct: 6, gst: 1.56, total: 27.61,
};

function fmt(n: number) { return `$${Math.abs(n).toFixed(2)}`; }

export default function OrderDetailsModal({ order = DEMO_ORDER, onPrint, onClose }: OrderDetailsModalProps) {
  const statusStyle = STATUS_COLORS[order.status] ?? { bg: "var(--c-surface-3)", color: "var(--c-text-muted)" };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 800, alignItems: 'flex-end', justifyContent: 'flex-start', padding: '8px' }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 560, maxWidth: "52vw", maxHeight: "calc(100vh - 60px)", marginBottom: 32, display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0, background: "var(--c-surface-2)" }}>
          <ClipboardList size={14} style={{ color: "var(--c-primary)" }} />
          <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)", flex: 1 }}>Order Details</span>
          <button className="btn btn-secondary btn-sm" onClick={onPrint} style={{ gap: 4 }}>
            <Printer size={11} /> Print
          </button>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {/* Body: two columns */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

          {/* Left: Order Information */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>Order Information</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <InfoRow label="Order No." value={order.order_no} bold />
              <InfoRow label="Type" value={order.type} />
              <InfoRow label="Table" value={order.table ?? "—"} />
              <InfoRow label="Customer" value={order.customer ?? "—"} />
              <InfoRow label="Date & Time" value={order.date_time} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-muted)" }}>Status</span>
                <span style={{ background: statusStyle.bg, color: statusStyle.color, padding: "2px 8px", borderRadius: "var(--radius-pill)", fontSize: 10, fontWeight: 700 }}>
                  {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Order Items */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>Order Items</div>
            {/* Column headers */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 32px 52px 60px", gap: 4, paddingBottom: 6, borderBottom: "1px solid var(--c-border)", fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase" }}>
              <span>Item</span>
              <span style={{ textAlign: "center" }}>Qty</span>
              <span style={{ textAlign: "right" }}>Price</span>
              <span style={{ textAlign: "right" }}>Total</span>
            </div>
            {order.items.map((item, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 32px 52px 60px", gap: 4, padding: "6px 0", borderBottom: "1px solid var(--c-divider)", alignItems: "start" }}>
                <div>
                  <div style={{ fontSize: "var(--fs-standard)", fontWeight: 500, color: "var(--c-text-primary)", lineHeight: 1.2 }}>{item.name}</div>
                  {item.variant && <div style={{ fontSize: 10, color: "var(--c-text-muted)", marginTop: 1 }}>{item.variant}</div>}
                </div>
                <span style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-secondary)", textAlign: "center" }}>{item.qty}</span>
                <span style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmt(item.unit_price)}</span>
                <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmt(item.total)}</span>
              </div>
            ))}

            {/* Totals */}
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
              <TotalRow label="Subtotal" value={fmt(order.subtotal)} />
              {order.discount_amount != null && order.discount_amount > 0 && (
                <TotalRow label={`Discount (${order.discount_pct ?? 0}%)`} value={`-${fmt(order.discount_amount)}`} accent="var(--c-success)" />
              )}
              <TotalRow label={`GST (${order.gst_pct ?? 6}%)`} value={fmt(order.gst)} />
              <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 6, marginTop: 2, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: "var(--fs-standard)", fontWeight: 700, color: "var(--c-text-primary)" }}>Total</span>
                <span style={{ fontSize: 15, fontWeight: 800, color: "var(--c-success)", fontVariantNumeric: "tabular-nums" }}>{fmt(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: "8px 14px", borderTop: "1px solid var(--c-border)", display: "flex", justifyContent: "flex-end", flexShrink: 0, background: "var(--c-surface-2)" }}>
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value, bold, valueColor }: { label: string; value: string; bold?: boolean; valueColor?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-muted)", flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: "var(--fs-standard)", color: valueColor ?? "var(--c-text-primary)", fontWeight: bold ? 700 : 500, textAlign: "right", wordBreak: "break-all" }}>{value}</span>
    </div>
  );
}

function TotalRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between" }}>
      <span style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-muted)" }}>{label}</span>
      <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: accent ?? "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </div>
  );
}
