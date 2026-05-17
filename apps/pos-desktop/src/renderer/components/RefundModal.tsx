import React, { useState } from "react";
import { CornerUpLeft, AlertTriangle, Check, X } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";
import PinOverrideModal from "./PinOverrideModal.tsx";

interface RefundItem { id: string; name: string; qty: number; line_total: number; }
interface TenderInfo { method: string; amount: number; }

interface RefundModalProps {
  orderId: string;
  orderTotal: number;
  items: RefundItem[];
  originalTenders: TenderInfo[];
  onRefund: (reason: string, refundTenders: TenderInfo[], itemIds: string[], overrideToken?: string) => void;
  onClose: () => void;
}

const REFUND_REASONS = ["Customer complaint", "Quality issue", "Wrong item served", "Overcharged", "Customer changed mind", "Other"];

function fmt(n: number) { return `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`; }

export default function RefundModal({ orderId, orderTotal, items, originalTenders, onRefund, onClose }: RefundModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set(items.map((i) => i.id)));
  const [refundTenders, setRefundTenders] = useState<TenderInfo[]>(originalTenders.map((t) => ({ method: t.method, amount: 0 })));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;
  const selectedItemsTotal = items.filter((i) => selectedItemIds.has(i.id)).reduce((sum, i) => sum + i.line_total, 0);
  const refundTotal = refundTenders.reduce((sum, t) => sum + t.amount, 0);

  const isCrossTender = refundTenders.some((rt) => {
    const original = originalTenders.find((ot) => ot.method === rt.method);
    return rt.amount > 0 && !original;
  });

  function toggleItem(id: string) {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function updateRefundTender(index: number, amount: number) {
    setRefundTenders((prev) => {
      const next = [...prev];
      next[index] = { method: originalTenders[index]!.method, amount: Math.max(0, amount) };
      return next;
    });
  }

  async function handleRefund(overrideToken?: string) {
    if (!selectedReason || selectedReason.length < 3) { toast("Please provide a reason (min 3 characters)", "warning"); return; }
    if (selectedItemIds.size === 0) { toast("Select at least one item to refund", "warning"); return; }
    if (Math.abs(refundTotal - selectedItemsTotal) > 0.01) { toast(`Refund total (${fmt(refundTotal)}) must equal selected items total (${fmt(selectedItemsTotal)})`, "warning"); return; }
    if (isCrossTender && !overrideToken) { setNeedsOverride(true); toast("Cross-tender refund requires dual-manager approval", "warning"); return; }

    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:refund", { order_id: orderId, reason: selectedReason, item_ids: Array.from(selectedItemIds), refund_tenders: refundTenders.filter((t) => t.amount > 0), override_token: overrideToken ?? null });
      toast("Refund processed successfully", "success");
      onRefund(selectedReason, refundTenders.filter((t) => t.amount > 0), Array.from(selectedItemIds), overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Refund failed";
      if (msg.includes("403") || msg.toLowerCase().includes("forbidden") || msg.toLowerCase().includes("elevation")) { setNeedsOverride(true); }
      else { toast(msg, "error"); }
    } finally { setIsSubmitting(false); }
  }

  if (needsOverride) {
    return <PinOverrideModal permission="order:refund" actionLabel={isCrossTender ? "Cross-tender refund" : "Process refund"} onSuccess={(token) => handleRefund(token)} onClose={() => setNeedsOverride(false)} />;
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 560, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <CornerUpLeft size={18} color="var(--c-text-primary)" />
            </div>
            <div>
              <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Process Refund</div>
              <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>Order #{orderId.slice(-8)} · Original: {fmt(orderTotal)}</div>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {isCrossTender && (
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--c-danger-bg)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-4)" }}>
            <AlertTriangle size={14} color="var(--c-danger)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-danger)", fontWeight: 600 }}>Cross-tender refund detected. Manager approval required.</span>
          </div>
        )}

        {/* Items */}
        <div style={{ marginBottom: "var(--space-4)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Items to Refund</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
            {items.map((item) => {
              const selected = selectedItemIds.has(item.id);
              return (
                <button key={item.id} type="button" onClick={() => toggleItem(item.id)}
                  style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${selected ? "var(--c-primary)" : "var(--c-border)"}`, background: selected ? "var(--c-info-bg)" : "var(--c-surface-2)", cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
                >
                  <div style={{ width: 18, height: 18, borderRadius: "var(--radius-sm)", border: `1.5px solid ${selected ? "var(--c-primary)" : "var(--c-border)"}`, background: selected ? "var(--c-primary)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {selected && <Check size={11} color="#fff" strokeWidth={3} />}
                  </div>
                  <span style={{ flex: 1, fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)" }}>{item.name} × {item.qty}</span>
                  <span style={{ fontSize: "var(--fs-standard)", fontWeight: 700, color: "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>{fmt(item.line_total)}</span>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: "var(--space-2)", textAlign: "right", fontSize: "var(--fs-standard)", fontWeight: 700, color: "var(--c-text-primary)" }}>
            Selected Total: <span style={{ color: "var(--c-text-primary)" }}>{fmt(selectedItemsTotal)}</span>
          </div>
        </div>

        {/* Tenders */}
        <div style={{ marginBottom: "var(--space-4)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Refund Tenders</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {originalTenders.map((t, idx) => (
              <div key={idx} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: "1px solid var(--c-border)", background: "var(--c-surface-2)" }}>
                <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, flex: 1, color: "var(--c-text-primary)" }}>{t.method}</span>
                <span style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)" }}>Orig: {fmt(t.amount)}</span>
                <input
                  type="number" min={0} max={t.amount} step={0.01} value={refundTenders[idx]?.amount || ""}
                  onChange={(e) => updateRefundTender(idx, Number(e.target.value))}
                  style={{ width: 100, padding: "6px 10px", borderRadius: "var(--radius-md)", background: "var(--c-surface-3)", border: "1px solid var(--c-border)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontWeight: 700, textAlign: "right", fontVariantNumeric: "tabular-nums" }}
                />
              </div>
            ))}
          </div>
          <div style={{ marginTop: "var(--space-2)", textAlign: "right", fontSize: "var(--fs-standard)", fontWeight: 700, color: "var(--c-text-primary)" }}>
            Refund Total: <span style={{ color: refundTotal === selectedItemsTotal ? "var(--c-success)" : "var(--c-danger)" }}>{fmt(refundTotal)}</span>
          </div>
        </div>

        {/* Reason */}
        <div style={{ marginBottom: "var(--space-4)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Refund Reason</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
            {REFUND_REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)}
                style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${reason === r ? "var(--c-primary)" : "var(--c-border)"}`, background: reason === r ? "var(--c-info-bg)" : "var(--c-surface-2)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontWeight: reason === r ? 600 : 400, cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
              >{r}</button>
            ))}
          </div>
          {reason === "Other" && (
            <textarea value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Describe the reason…" rows={3}
              style={{ width: "100%", padding: "8px 12px", marginTop: "var(--space-2)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontFamily: "inherit", resize: "vertical" }}
            />
          )}
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
          <button className="btn btn-primary" style={{ flex: 2 }}
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0 || refundTotal !== selectedItemsTotal}
            onClick={() => handleRefund()}
          >
            <CornerUpLeft size={14} />
            {isSubmitting ? "Processing…" : `Refund ${fmt(refundTotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
