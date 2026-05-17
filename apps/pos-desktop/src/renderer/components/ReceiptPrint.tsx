import React from "react";
import { Printer, X, Receipt } from "lucide-react";

export interface ReceiptItem { name: string; qty: number; unit_price: number; line_total: number; variant?: string | null; modifiers?: string[]; }
export interface ReceiptData { outlet_name: string; outlet_address?: string; outlet_phone?: string; ntnc?: string; bill_number: string; order_id: string; order_number: string; order_type: string; table_name?: string | null; table_number?: string | null; customer_name?: string | null; cashier_name: string; date: string; items: ReceiptItem[]; subtotal: number; discount_pct?: number; discount_amount?: number; gst_pct?: number; gst_amount?: number; service_charge_pct?: number; service_charge_amount?: number; total: number; tendered?: number; change_due?: number; tenders?: { method: string; amount: number }[]; }

interface ReceiptPrintProps { data: ReceiptData; isDuplicate?: boolean; copyType?: "customer" | "merchant"; onPrint?: () => void; onClose?: () => void; }

function fmtPkr(n: number) { return n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function ReceiptPrint({ data, isDuplicate = false, copyType = "customer", onPrint, onClose }: ReceiptPrintProps) {
  const receiptRef = React.useRef<HTMLDivElement>(null);

  function generateEscPos(): string {
    const cmds: string[] = [];
    cmds.push("\x1B\x40");
    cmds.push("\x1B\x61\x01");
    cmds.push(`${data.outlet_name}\n`);
    if (data.outlet_address) cmds.push(`${data.outlet_address}\n`);
    if (data.outlet_phone) cmds.push(`Phone: ${data.outlet_phone}\n`);
    if (data.ntnc) cmds.push(`NTN: ${data.ntnc}\n`);
    cmds.push("\x1D\x21\x11");
    cmds.push(`Bill #${data.bill_number}\n`);
    cmds.push("\x1D\x21\x00");
    if (isDuplicate) cmds.push("\x1B\x61\x01*** DUPLICATE ***\n");
    cmds.push(`${copyType === "customer" ? "Customer" : "Merchant"} Copy\n`);
    cmds.push("\x1B\x61\x00");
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
    cmds.push("\x1B\x61\x01");
    cmds.push("\x1D\x21\x11");
    cmds.push(`TOTAL: ${fmtPkr(data.total)}\n`);
    cmds.push("\x1D\x21\x00");
    if (data.tendered !== undefined) cmds.push(`Tendered: ${fmtPkr(data.tendered)}\n`);
    if (data.change_due !== undefined) cmds.push(`Change:   ${fmtPkr(data.change_due)}\n`);
    if (data.tenders?.length) data.tenders.forEach((t) => cmds.push(`${t.method}: ${fmtPkr(t.amount)}\n`));
    cmds.push("\nThank you!\n");
    cmds.push("\x1D\x56\x42\x03");
    return cmds.join("");
  }

  async function handlePrint() {
    try {
      await window.pos.invoke("pos:order:print_receipt", { order_id: data.order_id, escpos: generateEscPos() } as any);
      onPrint?.();
    } catch (err) { console.error("Print failed:", err); }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }} style={{ zIndex: 600 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-4)", width: 420, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-3)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <Receipt size={16} color="var(--c-text-primary)" />
            <h3 style={{ margin: 0, fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Receipt Preview</h3>
          </div>
          <button className="btn-icon" onClick={() => onClose?.()}><X size={14} /></button>
        </div>

        <div ref={receiptRef} style={{ background: "#fff", color: "#000", padding: "16px 12px", fontFamily: "'Courier New', Courier, monospace", fontSize: 12, lineHeight: 1.4, borderRadius: "var(--radius-sm)", position: "relative", overflow: "hidden" }}>
          {isDuplicate && <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%) rotate(-30deg)", fontSize: 48, fontWeight: 900, color: "rgba(220, 38, 38, 0.15)", textTransform: "uppercase", letterSpacing: "0.1em", pointerEvents: "none", whiteSpace: "nowrap" }}>DUPLICATE</div>}
          <div style={{ textAlign: "center", marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{data.outlet_name}</div>
            {data.outlet_address && <div style={{ fontSize: 10 }}>{data.outlet_address}</div>}
            {data.outlet_phone && <div style={{ fontSize: 10 }}>Ph: {data.outlet_phone}</div>}
            {data.ntnc && <div style={{ fontSize: 10 }}>NTN: {data.ntnc}</div>}
          </div>
          <div style={{ textAlign: "center", fontSize: 16, fontWeight: 700, margin: "6px 0" }}>BILL #{data.bill_number}</div>
          <div style={{ textAlign: "center", fontSize: 10, marginBottom: 6, textTransform: "uppercase" }}>{copyType === "customer" ? "Customer Copy" : "Merchant Copy"}</div>
          <div style={{ borderTop: "1px dashed #000", borderBottom: "1px dashed #000", padding: "4px 0", marginBottom: 6, fontSize: 10 }}>
            <div>Date: {data.date}</div>
            <div>Cashier: {data.cashier_name}</div>
            <div>Type: {data.order_type}</div>
            {data.table_name && <div>Table: {data.table_name}</div>}
          </div>
          {data.items.map((item, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ flex: 1 }}>{item.name}{item.variant ? ` (${item.variant})` : ""}</span><span>{fmtPkr(item.line_total)}</span></div>
              {item.modifiers && item.modifiers.length > 0 && <div style={{ fontSize: 10, paddingLeft: 8, color: "#333" }}>+ {item.modifiers.join(", ")}</div>}
              <div style={{ fontSize: 10, color: "#555" }}>{item.qty} x {fmtPkr(item.unit_price)}</div>
            </div>
          ))}
          <div style={{ borderTop: "1px dashed #000", marginTop: 6, paddingTop: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal</span><span>{fmtPkr(data.subtotal)}</span></div>
            {data.discount_amount !== undefined && data.discount_amount > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>Discount {data.discount_pct ? `(${data.discount_pct}%)` : ""}</span><span>-{fmtPkr(data.discount_amount)}</span></div>}
            {data.gst_amount !== undefined && data.gst_amount > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>GST {data.gst_pct ? `(${data.gst_pct}%)` : ""}</span><span>{fmtPkr(data.gst_amount)}</span></div>}
            {data.service_charge_amount !== undefined && data.service_charge_amount > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>Service Chg {data.service_charge_pct ? `(${data.service_charge_pct}%)` : ""}</span><span>{fmtPkr(data.service_charge_amount)}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 14, marginTop: 4 }}><span>TOTAL</span><span>PKR {fmtPkr(data.total)}</span></div>
            {data.tendered !== undefined && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginTop: 2 }}><span>Tendered</span><span>{fmtPkr(data.tendered)}</span></div>}
            {data.change_due !== undefined && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}><span>Change</span><span>{fmtPkr(data.change_due)}</span></div>}
            {data.tenders?.map((t, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}><span>{t.method}</span><span>{fmtPkr(t.amount)}</span></div>)}
          </div>
          <div style={{ textAlign: "center", marginTop: 8, fontSize: 10 }}>Thank you for dining with us!</div>
        </div>

        <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-2)" }}>
          <button className="btn btn-secondary" onClick={() => onClose?.()} style={{ flex: 1 }}>Close</button>
          <button className="btn btn-primary" onClick={handlePrint} style={{ flex: 2 }}><Printer size={14} /> Print to Thermal</button>
        </div>
      </div>
    </div>
  );
}
