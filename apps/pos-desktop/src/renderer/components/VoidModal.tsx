import React, { useState } from "react";
import { Trash2, X, AlertTriangle } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";
import PinOverrideModal from "./PinOverrideModal.tsx";

interface VoidModalProps {
  orderId: string;
  orderTotal: number;
  items: { id: string; name: string; qty: number; line_total: number }[];
  onVoid: (reason: string, overrideToken?: string) => void;
  onClose: () => void;
}

const VOID_REASONS = ["Customer changed mind", "Wrong item ordered", "Duplicate order", "Kitchen cannot prepare", "Customer left", "Other"];

export default function VoidModal({ orderId, orderTotal, items, onVoid, onClose }: VoidModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;

  async function handleVoid(overrideToken?: string) {
    if (!selectedReason || selectedReason.length < 3) { toast("Please provide a reason (min 3 characters)", "warning"); return; }
    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:void", { order_id: orderId, reason: selectedReason, ...(overrideToken ? { override_token: overrideToken } : {}) });
      toast("Order voided successfully", "success");
      onVoid(selectedReason, overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Void failed";
      if (msg.includes("403") || msg.toLowerCase().includes("forbidden") || msg.toLowerCase().includes("elevation")) setNeedsOverride(true);
      else toast(msg, "error");
    } finally { setIsSubmitting(false); }
  }

  if (needsOverride) {
    return <PinOverrideModal permission="order:void" actionLabel="Void order" onSuccess={(token) => handleVoid(token)} onClose={() => setNeedsOverride(false)} />;
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 460, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-danger-bg)", border: "1px solid rgba(239,68,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Trash2 size={18} color="var(--c-danger)" />
            </div>
            <div>
              <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Void Order</div>
              <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>
                #{orderId.slice(-8)} · {items.length} item{items.length !== 1 ? "s" : ""} · PKR {orderTotal.toLocaleString("en-PK")}
              </div>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {/* Warning */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-3) var(--space-3)", background: "var(--c-danger-bg)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-4)" }}>
          <AlertTriangle size={14} color="var(--c-danger)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-danger)", fontWeight: 500 }}>This will permanently remove the order before it reaches the kitchen.</span>
        </div>

        {/* Reason */}
        <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Void Reason</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", marginBottom: "var(--space-3)" }}>
          {VOID_REASONS.map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)}
              style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${reason === r ? "var(--c-primary)" : "var(--c-border)"}`, background: reason === r ? "var(--c-info-bg)" : "var(--c-surface-2)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontWeight: reason === r ? 600 : 400, cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
            >{r}</button>
          ))}
        </div>

        {reason === "Other" && (
          <textarea value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Describe the reason…" rows={3}
            style={{ width: "100%", padding: "8px 12px", marginBottom: "var(--space-4)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontFamily: "inherit", resize: "vertical" }}
          />
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-4)" }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
          <button className="btn btn-danger" style={{ flex: 2 }}
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3}
            onClick={() => handleVoid()}
          >
            <Trash2 size={14} />
            {isSubmitting ? "Processing…" : "Confirm Void"}
          </button>
        </div>
      </div>
    </div>
  );
}
