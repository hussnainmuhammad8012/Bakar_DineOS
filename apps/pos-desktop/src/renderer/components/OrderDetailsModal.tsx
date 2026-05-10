/**
 * OrderDetailsModal — DESIGN_GUIDE §7.4
 * Two-column layout: Order info + items table, Print + Close actions
 */
import React from "react";

interface OrderItem {
  name: string;
  qty: number;
  unit_price: number;
  total: number;
}

interface OrderDetails {
  order_no: string;
  type: string;
  table?: string;
  customer?: string;
  date_time: string;
  status: string;
  items: OrderItem[];
  subtotal: number;
  discount?: number;
  gst: number;
  total: number;
}

interface OrderDetailsModalProps {
  order?: OrderDetails;
  onPrint?: () => void;
  onClose: () => void;
}

const DEMO_ORDER: OrderDetails = {
  order_no: "ORD-176",
  type: "Dine In",
  table: "Table 08",
  customer: "Walk-in Customer",
  date_time: "09 Apr 2026, 09:41:32 PM",
  status: "Completed",
  items: [
    { name: "Chicken Tikka Pizza\nRegular - Extra Cheese", qty: 1, unit_price: 12.99, total: 12.99 },
    { name: "Garlic Bread (2pcs)", qty: 1, unit_price: 4.49, total: 4.49 },
    { name: "Coca Cola (Can)", qty: 2, unit_price: 2.49, total: 4.98 },
    { name: "Cheesy Nachos", qty: 1, unit_price: 6.49, total: 6.49 },
  ],
  subtotal: 28.95,
  discount: 2.90,
  gst: 1.56,
  total: 27.61,
};

export default function OrderDetailsModal({ order = DEMO_ORDER, onPrint, onClose }: OrderDetailsModalProps) {
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 700 }}>
      <div className="modal-card" style={{ width: 640, maxWidth: "90vw", maxHeight: "85vh", display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" }}>
        {/* Header */}
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0, fontSize: "var(--fs-lg)", color: "var(--c-text-primary)" }}>Order Details</h3>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="header-btn header-btn-primary" onClick={onPrint}>
              <span>🖨️</span> Print
            </button>
            <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--c-text-muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
          {/* Two-column layout */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 20 }}>
            {/* Order Info */}
            <div>
              <h4 style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Order Information</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <InfoRow label="Order No." value={order.order_no} />
                <InfoRow label="Type" value={order.type} />
                <InfoRow label="Table" value={order.table ?? "—"} />
                <InfoRow label="Customer" value={order.customer ?? "—"} />
                <InfoRow label="Date & Time" value={order.date_time} />
                <InfoRow label="Status" value={order.status} valueColor="var(--c-success)" />
              </div>
            </div>

            {/* Items Table */}
            <div>
              <h4 style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Order Items</h4>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--fs-sm)" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--c-border)" }}>
                    <th style={{ textAlign: "left", padding: "6px 0", color: "var(--c-text-muted)", fontWeight: 600 }}>Item</th>
                    <th style={{ textAlign: "center", padding: "6px 0", color: "var(--c-text-muted)", fontWeight: 600 }}>Qty</th>
                    <th style={{ textAlign: "right", padding: "6px 0", color: "var(--c-text-muted)", fontWeight: 600 }}>Price</th>
                    <th style={{ textAlign: "right", padding: "6px 0", color: "var(--c-text-muted)", fontWeight: 600 }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--c-divider)" }}>
                      <td style={{ padding: "8px 0", color: "var(--c-text-primary)", whiteSpace: "pre-line" }}>{item.name}</td>
                      <td style={{ padding: "8px 0", textAlign: "center", color: "var(--c-text-secondary)" }}>{item.qty}</td>
                      <td style={{ padding: "8px 0", textAlign: "right", color: "var(--c-text-secondary)", fontVariantNumeric: "tabular-nums" }}>${item.unit_price.toFixed(2)}</td>
                      <td style={{ padding: "8px 0", textAlign: "right", color: "var(--c-text-primary)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>${item.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 16, marginTop: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 280, marginLeft: "auto" }}>
              <TotalLine label="Subtotal" value={order.subtotal} />
              {order.discount && order.discount > 0 && (
                <TotalLine label={`Discount (${((order.discount / order.subtotal) * 100).toFixed(0)}%)`} value={-order.discount} accent="var(--c-success)" />
              )}
              <TotalLine label="GST (6%)" value={order.gst} />
              <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 8, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: "var(--fs-md)", fontWeight: 700, color: "var(--c-text-primary)" }}>Total</span>
                <span style={{ fontSize: "var(--fs-xl)", fontWeight: 800, color: "var(--c-success)", fontVariantNumeric: "tabular-nums" }}>${order.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--fs-sm)" }}>
      <span style={{ color: "var(--c-text-muted)" }}>{label}</span>
      <span style={{ color: valueColor ?? "var(--c-text-primary)", fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function TotalLine({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--fs-sm)" }}>
      <span style={{ color: "var(--c-text-muted)" }}>{label}</span>
      <span style={{ color: accent ?? "var(--c-text-primary)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
        {value < 0 ? "-" : ""}${Math.abs(value).toFixed(2)}
      </span>
    </div>
  );
}
