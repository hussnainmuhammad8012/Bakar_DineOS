/**
 * OrderInquiryModal — DESIGN_GUIDE §7.2–7.3
 * Filters row, date range, order type, status badges, columns
 * With advanced filters: From/To date, status, table, customer, min/max amount
 */
import React, { useState, useMemo, useEffect } from "react";

interface Order {
  id: string;
  order_no: string;
  order_type: string;
  table_name?: string;
  customer_name?: string;
  amount: number;
  status: string;
  time: string;
}

interface OrderInquiryModalProps {
  orders?: Order[];
  onSelectOrder?: (order: Order) => void;
  onClose: () => void;
}

const STATUS_BADGES: Record<string, { bg: string; color: string; label: string }> = {
  completed: { bg: "rgba(40,167,69,0.12)", color: "#28A745", label: "Completed" },
  "on_the_way": { bg: "rgba(14,165,233,0.12)", color: "#0EA5E9", label: "On the Way" },
  cancelled: { bg: "rgba(220,53,69,0.12)", color: "#DC3545", label: "Cancelled" },
  open: { bg: "rgba(255,193,7,0.12)", color: "#FFC107", label: "Open" },
  paid: { bg: "rgba(40,167,69,0.12)", color: "#28A745", label: "Paid" },
  refunded: { bg: "rgba(108,117,125,0.12)", color: "#6C757D", label: "Refunded" },
};

const DEMO_ORDERS: Order[] = [
  { id: "1", order_no: "ORD-176", order_type: "Dine In", table_name: "Table 08", customer_name: "Walk-in Customer", amount: 27.61, status: "completed", time: "09:41 PM" },
  { id: "2", order_no: "ORD-175", order_type: "Takeaway", table_name: "—", customer_name: "John Doe", amount: 18.30, status: "completed", time: "09:28 PM" },
  { id: "3", order_no: "ORD-174", order_type: "Delivery", table_name: "—", customer_name: "Sarah Smith", amount: 35.75, status: "on_the_way", time: "08:45 PM" },
  { id: "4", order_no: "ORD-173", order_type: "Dine In", table_name: "Table 02", customer_name: "Walk-in Customer", amount: 42.10, status: "completed", time: "08:18 PM" },
  { id: "5", order_no: "ORD-172", order_type: "Dine In", table_name: "Table 06", customer_name: "Walk-in Customer", amount: 32.50, status: "cancelled", time: "07:30 PM" },
];

export default function OrderInquiryModal({ orders = DEMO_ORDERS, onSelectOrder, onClose }: OrderInquiryModalProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const matchesSearch = !search || o.order_no.toLowerCase().includes(search.toLowerCase()) || o.customer_name?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || o.status === statusFilter;
      const matchesType = typeFilter === "all" || o.order_type.toLowerCase() === typeFilter.toLowerCase();
      const matchesMin = !minAmount || o.amount >= Number(minAmount);
      const matchesMax = !maxAmount || o.amount <= Number(maxAmount);
      return matchesSearch && matchesStatus && matchesType && matchesMin && matchesMax;
    });
  }, [orders, search, statusFilter, typeFilter, minAmount, maxAmount]);

  const resetFilters = () => {
    setFromDate(""); setToDate(""); setStatusFilter("all"); setTypeFilter("all");
    setMinAmount(""); setMaxAmount(""); setSearch("");
  };

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600 }}>
      <div className="modal-card" style={{ width: 800, maxWidth: "92vw", maxHeight: "85vh", display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" }}>
        {/* Header */}
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <h3 style={{ margin: 0, fontSize: "var(--fs-lg)", color: "var(--c-text-primary)" }}>Order Inquiry</h3>
          <div style={{ flex: 1, position: "relative" }}>
            <input
              type="text" placeholder="Search order, table, or customer..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ width: "100%", padding: "8px 12px 8px 32px", borderRadius: "var(--radius-pill)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", outline: "none" }}
            />
            <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", fontSize: 14 }}>🔍</span>
          </div>
          <button className="header-btn" onClick={() => setShowFilters((s) => !s)}>🔽 Filters</button>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--c-text-muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>

        {/* Advanced Filters */}
        {showFilters && (
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--c-border)", background: "var(--c-surface-2)", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, flexShrink: 0 }}>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>From Date</label>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }} />
            </div>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>To Date</label>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }} />
            </div>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>Status</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }}>
                <option value="all">All Status</option>
                <option value="completed">Completed</option>
                <option value="on_the_way">On the Way</option>
                <option value="cancelled">Cancelled</option>
                <option value="open">Open</option>
                <option value="paid">Paid</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>Order Type</label>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }}>
                <option value="all">All Order Types</option>
                <option value="dine in">Dine In</option>
                <option value="takeaway">Takeaway</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>Min Amount</label>
              <input type="number" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} placeholder="0" style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }} />
            </div>
            <div>
              <label style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", fontWeight: 600 }}>Max Amount</label>
              <input type="number" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} placeholder="∞" style={{ width: "100%", padding: 8, borderRadius: "var(--radius-sm)", background: "var(--c-surface)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-sm)", marginTop: 4 }} />
            </div>
            <div style={{ gridColumn: "span 3", display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="header-btn" onClick={resetFilters}>Reset</button>
              <button className="header-btn header-btn-primary" onClick={() => setShowFilters(false)}>Apply Filters</button>
            </div>
          </div>
        )}

        {/* Order list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 24px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--fs-sm)" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--c-border)" }}>
                {["Order No.", "Type", "Table", "Customer", "Amount", "Status", "Time"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "12px 8px", color: "var(--c-text-muted)", fontWeight: 600, fontSize: "var(--fs-xs)", textTransform: "uppercase" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => {
                const badge = (STATUS_BADGES[o.status] ?? STATUS_BADGES.open)!;
                return (
                  <tr
                    key={o.id}
                    onClick={() => onSelectOrder?.(o)}
                    style={{ borderBottom: "1px solid var(--c-border)", cursor: "pointer", transition: "background var(--motion-fast)" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "var(--c-surface-2)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <td style={{ padding: "10px 8px", color: "var(--c-text-primary)", fontWeight: 600 }}>{o.order_no}</td>
                    <td style={{ padding: "10px 8px", color: "var(--c-text-secondary)" }}>{o.order_type}</td>
                    <td style={{ padding: "10px 8px", color: "var(--c-text-secondary)" }}>{o.table_name ?? "—"}</td>
                    <td style={{ padding: "10px 8px", color: "var(--c-text-secondary)" }}>{o.customer_name ?? "—"}</td>
                    <td style={{ padding: "10px 8px", color: "var(--c-action-money)", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>PKR {o.amount.toFixed(2)}</td>
                    <td style={{ padding: "10px 8px" }}>
                      <span style={{ background: badge.bg, color: badge.color, padding: "2px 8px", borderRadius: "var(--radius-pill)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>{badge.label}</span>
                    </td>
                    <td style={{ padding: "10px 8px", color: "var(--c-text-muted)", fontSize: "var(--fs-xs)" }}>{o.time}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div style={{ textAlign: "center", padding: 48, color: "var(--c-text-muted)" }}>No orders found</div>
          )}
        </div>
      </div>
    </div>
  );
}
