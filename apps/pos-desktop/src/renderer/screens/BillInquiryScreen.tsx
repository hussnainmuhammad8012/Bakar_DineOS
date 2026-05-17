import React, { useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { useToast } from "../hooks/useToast.ts";
import { Search, ArrowLeft, Printer, FileText, ReceiptText } from "lucide-react";

function fmt(n: number) {
  return `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 0 })}`;
}

export default function BillInquiryScreen() {
  const { setOverlay } = useUIStore();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async () => {
    if (!search.trim()) return;
    setIsLoading(true);
    try {
      const billNum = Number(search);
      const res = await window.pos.invoke("pos:bills:search", {
        ...(billNum ? { bill_number: billNum } : {}),
      });
      setResults((res as any).orders ?? []);
    } catch (err: any) {
      toast(`Search failed: ${err.message}`, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReprint = async (id: string) => {
    try {
      await window.pos.invoke("pos:bills:reprint", { order_id: id });
      toast("Receipt sent to printer", "success");
    } catch (err: any) {
      toast(`Reprint failed: ${err.message}`, "error");
    }
  };

  const statusColor = (status: string) =>
    status === "paid" ? "var(--c-success)" : status === "open" ? "var(--c-warning)" : "var(--c-danger)";
  const statusBg = (status: string) =>
    status === "paid" ? "var(--c-success-bg)" : status === "open" ? "var(--c-warning-bg)" : "var(--c-danger-bg)";

  return (
    <div className="app-root" style={{ background: "var(--c-bg)" }}>
      {/* Header */}
      <div className="header-bar" style={{ padding: "0 var(--space-4)" }}>
        <div className="header-brand">
          <ReceiptText size={20} className="text-secondary" />
          Bill Inquiry
        </div>

        {/* Search Bar */}
        <div style={{ flex: 1, maxWidth: "480px", display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
            <input
              type="text"
              placeholder="Search by Bill #, Phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              style={{
                width: "100%", padding: "6px 12px 6px 32px",
                background: "var(--c-surface-2)", border: "1px solid var(--c-border)",
                borderRadius: "var(--radius-md)", color: "var(--c-text-primary)",
                fontSize: "var(--fs-standard)", outline: "none",
              }}
            />
          </div>
          <button className="btn btn-primary" onClick={handleSearch} disabled={isLoading} style={{ height: '28px' }}>
            <Search size={13} /> Search
          </button>
        </div>

        <button className="btn btn-ghost" onClick={() => setOverlay("main_order")}>
          <ArrowLeft size={14} /> Back
        </button>
      </div>

      {/* Results Table */}
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {/* Table header */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "100px 1fr 100px 120px 100px 80px",
          padding: "var(--space-2) var(--space-4)",
          background: "var(--c-surface-2)",
          borderBottom: "1px solid var(--c-border)",
          color: "var(--c-text-muted)",
          fontSize: "var(--fs-label)",
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: "0.04em",
          flexShrink: 0,
        }}>
          <span>Bill #</span>
          <span>Date</span>
          <span>Type</span>
          <span style={{ textAlign: "right" }}>Total</span>
          <span style={{ textAlign: "center" }}>Status</span>
          <span style={{ textAlign: "right" }}>Actions</span>
        </div>

        {/* Table body */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {results.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--c-text-muted)", gap: "var(--space-3)" }}>
              <FileText size={48} opacity={0.2} />
              <span>{search ? "No results found." : "Enter a bill number or phone to search."}</span>
            </div>
          ) : (
            results.map((order, i) => (
              <div
                key={order.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "100px 1fr 100px 120px 100px 80px",
                  padding: "var(--space-2) var(--space-4)",
                  borderBottom: "1px solid var(--c-border)",
                  alignItems: "center",
                  background: i % 2 === 0 ? "transparent" : "var(--c-surface)",
                  transition: "background var(--motion-fast)",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--c-surface-2)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "var(--c-surface)")}
              >
                <span style={{ fontWeight: 600, color: "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  #{order.bill_number}
                </span>
                <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-secondary)" }}>
                  {new Date(order.created_at).toLocaleString()}
                </span>
                <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", textTransform: "capitalize" }}>
                  {(order.order_type ?? "").replace("_", " ")}
                </span>
                <span style={{ textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: "var(--c-text-primary)" }}>
                  {fmt(order.total_pkr ?? 0)}
                </span>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <span style={{
                    fontSize: "var(--fs-label)", fontWeight: 600, padding: "2px 8px",
                    borderRadius: "var(--radius-pill)", background: statusBg(order.status),
                    color: statusColor(order.status), textTransform: "capitalize",
                  }}>
                    {order.status}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => handleReprint(order.id)}
                    title="Reprint receipt"
                    style={{ height: '24px', padding: '0 8px' }}
                  >
                    <Printer size={12} /> Reprint
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
