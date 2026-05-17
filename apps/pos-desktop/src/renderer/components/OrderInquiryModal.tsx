import React, { useState, useMemo } from "react";
import { Search, X, ListOrdered, SlidersHorizontal, Calendar } from "lucide-react";

export interface Order {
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

const STATUS_CONFIG: Record<string, { bg: string; color: string; label: string }> = {
  completed:  { bg: "var(--c-success-bg)", color: "var(--c-success)", label: "Completed" },
  on_the_way: { bg: "var(--c-info-bg)",    color: "var(--c-info)",    label: "On the Way" },
  cancelled:  { bg: "var(--c-danger-bg)",  color: "var(--c-danger)",  label: "Cancelled" },
  open:       { bg: "var(--c-warning-bg)", color: "var(--c-warning)", label: "Open" },
  paid:       { bg: "var(--c-success-bg)", color: "var(--c-success)", label: "Paid" },
  refunded:   { bg: "var(--c-surface-3)",  color: "var(--c-text-muted)", label: "Refunded" },
};

const today = new Date().toLocaleDateString("en-CA");

const DEMO_ORDERS: Order[] = [
  { id: "1", order_no: "ORD-176", order_type: "Dine In",  table_name: "Table 08", customer_name: "Walk-in Customer", amount: 2761, status: "completed",  time: "09:45 PM" },
  { id: "2", order_no: "ORD-175", order_type: "Takeaway", table_name: "—",        customer_name: "John Doe",         amount: 1830, status: "completed",  time: "09:28 PM" },
  { id: "3", order_no: "ORD-174", order_type: "Delivery", table_name: "—",        customer_name: "Sarah Smith",      amount: 3575, status: "on_the_way", time: "08:45 PM" },
  { id: "4", order_no: "ORD-173", order_type: "Dine In",  table_name: "Table 02", customer_name: "Walk-in Customer", amount: 4210, status: "completed",  time: "08:18 PM" },
  { id: "5", order_no: "ORD-172", order_type: "Dine In",  table_name: "Table 06", customer_name: "Walk-in Customer", amount: 3250, status: "cancelled",  time: "07:30 PM" },
];

const inputStyle: React.CSSProperties = {
  padding: "5px 10px", background: "var(--c-surface)", border: "1px solid var(--c-border)",
  borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", width: "100%",
};

export default function OrderInquiryModal({ orders = DEMO_ORDERS, onSelectOrder, onClose }: OrderInquiryModalProps) {
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [typeFilter, setTypeFilter] = useState("All Order Types");
  const [search, setSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => orders.filter((o) => {
    const q = search.toLowerCase();
    const matchSearch = !search || o.order_no.toLowerCase().includes(q) || (o.customer_name ?? "").toLowerCase().includes(q);
    const matchType = typeFilter === "All Order Types" || o.order_type.toLowerCase() === typeFilter.toLowerCase();
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchType && matchStatus;
  }), [orders, search, typeFilter, statusFilter]);

  return (
    <>
      <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600, alignItems: 'flex-start', justifyContent: 'flex-end', padding: '8px' }}>
        <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 600, maxWidth: "55vw", maxHeight: "calc(100vh - 60px)", marginTop: 44, display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>

          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderBottom: "1px solid var(--c-border)", flexShrink: 0, background: "var(--c-surface-2)" }}>
            <ListOrdered size={14} style={{ color: "var(--c-primary)" }} />
            <span style={{ fontWeight: 600, fontSize: "var(--fs-standard)", color: "var(--c-text-primary)", flex: 1 }}>Order Inquiry</span>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowAdvanced(true)} style={{ gap: 4 }}>
              <SlidersHorizontal size={11} /> Filters
            </button>
            <button className="btn-icon" onClick={onClose}><X size={14} /></button>
          </div>

          {/* Quick filter bar */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, padding: "8px 14px", borderBottom: "1px solid var(--c-border)", flexShrink: 0, background: "var(--c-surface-2)" }}>
            <div style={{ position: "relative" }}>
              <Calendar size={11} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)", pointerEvents: "none" }} />
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ ...inputStyle, paddingLeft: 26, fontSize: 11 }} />
            </div>
            <div style={{ position: "relative" }}>
              <Calendar size={11} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)", pointerEvents: "none" }} />
              <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ ...inputStyle, paddingLeft: 26, fontSize: 11 }} />
            </div>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ ...inputStyle, background: "var(--c-surface)" }}>
              <option>All Order Types</option>
              <option>Dine In</option>
              <option>Takeaway</option>
              <option>Delivery</option>
            </select>
            <div style={{ position: "relative" }}>
              <Search size={11} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
              <input type="text" placeholder="Search order, note..." value={search} onChange={e => setSearch(e.target.value)} style={{ ...inputStyle, paddingLeft: 26 }} />
            </div>
          </div>

          {/* Table header */}
          <div style={{ display: "grid", gridTemplateColumns: "80px 70px 80px 1fr 90px 85px 60px", padding: "6px 14px", background: "var(--c-surface-2)", borderBottom: "1px solid var(--c-border)", flexShrink: 0, color: "var(--c-text-muted)", fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            <span>Order No.</span><span>Type</span><span>Table</span>
            <span>Customer</span><span style={{ textAlign: "right" }}>Amount</span>
            <span style={{ textAlign: "center" }}>Status</span><span style={{ textAlign: "right" }}>Time</span>
          </div>

          {/* Rows */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            {filtered.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 100, color: "var(--c-text-muted)", gap: 8 }}>
                <Search size={28} opacity={0.2} /><span style={{ fontSize: "var(--fs-standard)" }}>No orders found</span>
              </div>
            ) : filtered.map((o, i) => {
              const badge = STATUS_CONFIG[o.status] ?? STATUS_CONFIG.open!;
              return (
                <div key={o.id} onClick={() => onSelectOrder?.(o)}
                  style={{ display: "grid", gridTemplateColumns: "80px 70px 80px 1fr 90px 85px 60px", padding: "7px 14px", alignItems: "center", borderBottom: "1px solid var(--c-border)", cursor: "pointer", background: i % 2 === 0 ? "transparent" : "var(--c-surface)", transition: "background var(--motion-fast)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--c-surface-2)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "var(--c-surface)")}
                >
                  <span style={{ fontWeight: 700, color: "var(--c-text-primary)", fontSize: "var(--fs-standard)" }}>{o.order_no}</span>
                  <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-secondary)" }}>{o.order_type}</span>
                  <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)" }}>{o.table_name ?? "—"}</span>
                  <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-secondary)" }}>{o.customer_name ?? "—"}</span>
                  <span style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)" }}>
                    ${(o.amount / 100).toFixed(2)}
                  </span>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <span style={{ background: badge.bg, color: badge.color, padding: "2px 7px", borderRadius: "var(--radius-pill)", fontSize: 10, fontWeight: 600 }}>{badge.label}</span>
                  </div>
                  <span style={{ textAlign: "right", fontSize: 10, color: "var(--c-text-muted)", fontVariantNumeric: "tabular-nums" }}>{o.time}</span>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div style={{ padding: "8px 14px", borderTop: "1px solid var(--c-border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0, background: "var(--c-surface-2)" }}>
            <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)" }}>{filtered.length} order{filtered.length !== 1 ? "s" : ""}</span>
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>

      {/* Advanced Filters Modal */}
      {showAdvanced && (
        <div className="modal-overlay" style={{ zIndex: 700 }} onClick={(e) => { if (e.target === e.currentTarget) setShowAdvanced(false); }}>
          <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 560, maxWidth: "94vw", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--c-border)", background: "var(--c-surface-2)" }}>
              <SlidersHorizontal size={14} style={{ color: "var(--c-primary)" }} />
              <span style={{ fontWeight: 600, fontSize: "var(--fs-standard)", flex: 1 }}>Order Inquiry Filters</span>
              <button className="btn-icon" onClick={() => setShowAdvanced(false)}><X size={14} /></button>
            </div>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>From Date</div>
                  <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ ...inputStyle }} />
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>To Date</div>
                  <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ ...inputStyle }} />
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Order Type</div>
                  <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ ...inputStyle }}>
                    <option>All Order Types</option>
                    <option>Dine In</option><option>Takeaway</option><option>Delivery</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Status</div>
                  <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle }}>
                    <option value="all">All Status</option>
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Table</div>
                  <select style={{ ...inputStyle }}><option>All Tables</option></select>
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Customer</div>
                  <div style={{ position: "relative" }}>
                    <Search size={11} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
                    <input type="text" placeholder="Search customer..." style={{ ...inputStyle, paddingLeft: 26 }} />
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Min Amount</div>
                  <input type="number" placeholder="Min Amount" style={{ ...inputStyle }} />
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "var(--c-text-muted)", textTransform: "uppercase", marginBottom: 5 }}>Max Amount</div>
                  <input type="number" placeholder="Max Amount" style={{ ...inputStyle }} />
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, padding: "10px 16px", borderTop: "1px solid var(--c-border)", justifyContent: "flex-end", background: "var(--c-surface-2)" }}>
              <button className="btn btn-secondary" onClick={() => { setStatusFilter("all"); setTypeFilter("All Order Types"); }}>Reset</button>
              <button className="btn btn-primary" onClick={() => setShowAdvanced(false)}>Apply Filters</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
