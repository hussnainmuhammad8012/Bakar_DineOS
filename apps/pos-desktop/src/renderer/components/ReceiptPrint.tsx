/**
 * ReceiptPrint — POS Operational Workflow §1.2.1, §20.5
 *
 * Thermal receipt rendering with:
 *   - PKR currency grouping (en-PK locale)
 *   - DUPLICATE watermark on reprints
 *   - ESC/POS command generation for thermal printers
 *   - Optional customer copy vs merchant copy headers
 */
import React from "react";

export interface ReceiptItem {
  name: string;
  qty: number;
  unit_price: number;
  line_total: number;
  variant?: string | null;
  modifiers?: string[];
}

export interface ReceiptData {
  outlet_name: string;
  outlet_address?: string;
  outlet_phone?: string;
  ntnc?: string; // National Tax Number
  bill_number: string;
  order_id: string;
  order_number: string;
  order_type: string;
  table_name?: string | null;
  table_number?: string | null;
  customer_name?: string | null;
  cashier_name: string;
  date: string;
  items: ReceiptItem[];
  subtotal: number;
  discount_pct?: number;
  discount_amount?: number;
  gst_pct?: number;
  gst_amount?: number;
  service_charge_pct?: number;
  service_charge_amount?: number;
  total: number;
  tendered?: number;
  change_due?: number;
  tenders?: { method: string; amount: number }[];
}

interface ReceiptPrintProps {
  data: ReceiptData;
  isDuplicate?: boolean;
  copyType?: "customer" | "merchant";
  onPrint?: () => void;
  onClose?: () => void;
}

function fmtPkr(n: number) {
  return n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ReceiptPrint({
  data,
  isDuplicate = false,
  copyType = "customer",
  onPrint,
  onClose,
}: ReceiptPrintProps) {
  const receiptRef = React.useRef<HTMLDivElement>(null);

  function generateEscPos(): string {
    // Simplified ESC/POS command string for thermal printer
    // In production this would be raw Uint8Array bytes
    const cmds: string[] = [];
    cmds.push("\x1B\x40"); // Initialize
    cmds.push("\x1B\x61\x01"); // Center align
    cmds.push(`${data.outlet_name}\n`);
    if (data.outlet_address) cmds.push(`${data.outlet_address}\n`);
    if (data.outlet_phone) cmds.push(`Phone: ${data.outlet_phone}\n`);
    if (data.ntnc) cmds.push(`NTN: ${data.ntnc}\n`);
    cmds.push("\x1D\x21\x11"); // Double-height
    cmds.push(`Bill #${data.bill_number}\n`);
    cmds.push("\x1D\x21\x00"); // Normal height
    if (isDuplicate) cmds.push("\x1B\x61\x01*** DUPLICATE ***\n");
    cmds.push(`${copyType === "customer" ? "Customer" : "Merchant"} Copy\n`);
    cmds.push("\x1B\x61\x00"); // Left align
    cmds.push(`Date: ${data.date}\n`);
    cmds.push(`Cashier: ${data.cashier_name}\n`);
    cmds.push(`Type: ${data.order_type}\n`);
    if (data.table_name) cmds.push(`Table: ${data.table_name}\n`);
    cmds.push("-".repeat(32) + "\n");
    data.items.forEach((item) => {
      const nameLine = `${item.name}${item.variant ? ` (${item.variant})` : ""}`;
      cmds.push(`${nameLine.slice(0, 24)}\n`);
      if (item.modifiers?.length) cmds.push(`  + ${item.modifiers.join(", ")}\n`);
      cmds.push(`  ${item.qty} x ${fmtPkr(item.unit_price)} = ${fmtPkr(item.line_total)}\n`);
    });
    cmds.push("-".repeat(32) + "\n");
    cmds.push(`Subtotal:      ${fmtPkr(data.subtotal)}\n`);
    if (data.discount_amount) cmds.push(`Discount:     -${fmtPkr(data.discount_amount)}\n`);
    if (data.gst_amount) cmds.push(`GST (${data.gst_pct}%):    ${fmtPkr(data.gst_amount)}\n`);
    if (data.service_charge_amount) cmds.push(`Svc Chg:      ${fmtPkr(data.service_charge_amount)}\n`);
    cmds.push("\x1B\x61\x01"); // Center
    cmds.push("\x1D\x21\x11"); // Double-height
    cmds.push(`TOTAL: ${fmtPkr(data.total)}\n`);
    cmds.push("\x1D\x21\x00"); // Normal
    if (data.tendered !== undefined) cmds.push(`Tendered: ${fmtPkr(data.tendered)}\n`);
    if (data.change_due !== undefined) cmds.push(`Change:   ${fmtPkr(data.change_due)}\n`);
    if (data.tenders?.length) {
      data.tenders.forEach((t) => cmds.push(`${t.method}: ${fmtPkr(t.amount)}\n`));
    }
    cmds.push("\nThank you!\n");
    cmds.push("\x1D\x56\x42\x03"); // Cut paper
    return cmds.join("");
  }

  async function handlePrint() {
    try {
      await window.pos.invoke("pos:order:print_receipt", { order_id: data.order_id, escpos: generateEscPos() } as any);
      onPrint?.();
    } catch (err: any) {
      console.error("Print failed:", err);
    }
  }

  return (
    <div
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.7)", zIndex: 600,
        display: "flex", alignItems: "center", justifyContent: "center",
        backdropFilter: "blur(2px)",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        style={{
          background: "var(--c-surface, #1A1D27)",
          border: "1px solid var(--c-border-strong, #3D4360)",
          borderRadius: "var(--radius-xl, 20px)",
          boxShadow: "var(--shadow-modal, 0 24px 64px rgba(0,0,0,0.7))",
          padding: 24,
          width: 420,
          maxWidth: "95vw",
          maxHeight: "90vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0, fontSize: "var(--fs-lg, 20px)", fontWeight: 700, color: "var(--c-text-primary, #F0F2F8)" }}>
            🧾 Receipt Preview
          </h3>
          <button
            onClick={() => onClose?.()}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--c-text-muted, #8891AA)", fontSize: 20, lineHeight: 1, padding: 4 }}
          >
            ×
          </button>
        </div>

        {/* Receipt preview (thermal paper style) */}
        <div
          ref={receiptRef}
          style={{
            background: "#fff",
            color: "#000",
            padding: "16px 12px",
            fontFamily: "'Courier New', monospace",
            fontSize: 12,
            lineHeight: 1.4,
            borderRadius: 4,
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* DUPLICATE watermark */}
          {isDuplicate && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%) rotate(-30deg)",
                fontSize: 48,
                fontWeight: 900,
                color: "rgba(220, 38, 38, 0.15)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                pointerEvents: "none",
                whiteSpace: "nowrap",
              }}
            >
              DUPLICATE
            </div>
          )}

          <div style={{ textAlign: "center", marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{data.outlet_name}</div>
            {data.outlet_address && <div style={{ fontSize: 10 }}>{data.outlet_address}</div>}
            {data.outlet_phone && <div style={{ fontSize: 10 }}>Ph: {data.outlet_phone}</div>}
            {data.ntnc && <div style={{ fontSize: 10 }}>NTN: {data.ntnc}</div>}
          </div>

          <div style={{ textAlign: "center", fontSize: 16, fontWeight: 700, margin: "6px 0" }}>
            BILL #{data.bill_number}
          </div>

          <div style={{ textAlign: "center", fontSize: 10, marginBottom: 6, textTransform: "uppercase" }}>
            {copyType === "customer" ? "Customer Copy" : "Merchant Copy"}
          </div>

          <div style={{ borderTop: "1px dashed #000", borderBottom: "1px dashed #000", padding: "4px 0", marginBottom: 6, fontSize: 10 }}>
            <div>Date: {data.date}</div>
            <div>Cashier: {data.cashier_name}</div>
            <div>Type: {data.order_type}</div>
            {data.table_name && <div>Table: {data.table_name}</div>}
          </div>

          {data.items.map((item, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ flex: 1 }}>{item.name}{item.variant ? ` (${item.variant})` : ""}</span>
                <span>{fmtPkr(item.line_total)}</span>
              </div>
              {item.modifiers && item.modifiers.length > 0 && (
                <div style={{ fontSize: 10, paddingLeft: 8, color: "#333" }}>+ {item.modifiers.join(", ")}</div>
              )}
              <div style={{ fontSize: 10, color: "#555" }}>
                {item.qty} x {fmtPkr(item.unit_price)}
              </div>
            </div>
          ))}

          <div style={{ borderTop: "1px dashed #000", marginTop: 6, paddingTop: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Subtotal</span>
              <span>{fmtPkr(data.subtotal)}</span>
            </div>
            {data.discount_amount !== undefined && data.discount_amount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Discount {data.discount_pct ? `(${data.discount_pct}%)` : ""}</span>
                <span>-{fmtPkr(data.discount_amount)}</span>
              </div>
            )}
            {data.gst_amount !== undefined && data.gst_amount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>GST {data.gst_pct ? `(${data.gst_pct}%)` : ""}</span>
                <span>{fmtPkr(data.gst_amount)}</span>
              </div>
            )}
            {data.service_charge_amount !== undefined && data.service_charge_amount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Service Chg {data.service_charge_pct ? `(${data.service_charge_pct}%)` : ""}</span>
                <span>{fmtPkr(data.service_charge_amount)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 14, marginTop: 4 }}>
              <span>TOTAL</span>
              <span>PKR {fmtPkr(data.total)}</span>
            </div>
            {data.tendered !== undefined && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginTop: 2 }}>
                <span>Tendered</span>
                <span>{fmtPkr(data.tendered)}</span>
              </div>
            )}
            {data.change_due !== undefined && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
                <span>Change</span>
                <span>{fmtPkr(data.change_due)}</span>
              </div>
            )}
            {data.tenders?.map((t, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
                <span>{t.method}</span>
                <span>{fmtPkr(t.amount)}</span>
              </div>
            ))}
          </div>

          <div style={{ textAlign: "center", marginTop: 8, fontSize: 10 }}>
            Thank you for dining with us!
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => onClose?.()}
            style={{
              flex: 1, minHeight: 48, borderRadius: 10,
              background: "var(--c-surface-2, #22263A)",
              border: "1px solid var(--c-border, #2E3347)",
              color: "var(--c-text-secondary, #C5CAD8)",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 600, cursor: "pointer",
            }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              flex: 2, minHeight: 48, borderRadius: 10,
              background: "var(--c-action-primary, #1F7A4D)",
              border: "none", color: "#fff",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 700,
              cursor: "pointer",
            }}
          >
            🖨️ Print to Thermal
          </button>
        </div>
      </div>
    </div>
  );
}
