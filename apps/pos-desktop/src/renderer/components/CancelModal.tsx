import React, { useState } from "react";
import { XCircle, X, AlertTriangle, Check } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";
import PinOverrideModal from "./PinOverrideModal.tsx";

interface CancelItem {
  id: string;
  name: string;
  qty: number;
  line_total: number;
  kitchen_status?: "pending" | "preparing" | "ready" | "served";
}

interface CancelModalProps {
  orderId: string;
  orderTotal: number;
  items: CancelItem[];
  onCancel: (reason: string, itemIds: string[], overrideToken?: string) => void;
  onClose: () => void;
}

const CANCEL_REASONS = ["Customer complaint", "Quality issue", "Wait time too long", "Wrong order prepared", "Customer left", "Other"];

const KITCHEN_STATUS_COLOR: Record<string, string> = {
  pending: "var(--c-warning)",
  preparing: "var(--c-info)",
  ready: "var(--c-success)",
  served: "var(--c-text-muted)",
};

export default function CancelModal({ orderId, orderTotal, items, onCancel, onClose }: CancelModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set(items.map((i) => i.id)));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;

  function toggleItem(id: string) {
    setSelectedItemIds((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }

  async function handleCancel(overrideToken?: string) {
    if (!selectedReason || selectedReason.length < 3) { toast("Please provide a reason (min 3 characters)", "warning"); return; }
    if (selectedItemIds.size === 0) { toast("Select at least one item to cancel", "warning"); return; }
    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:cancel", { order_id: orderId, reason: selectedReason, item_ids: Array.from(selectedItemIds), override_token: overrideToken ?? null });
      toast("Order cancelled successfully", "success");
      onCancel(selectedReason, Array.from(selectedItemIds), overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Cancel failed";
      if (msg.includes("403") || msg.toLowerCase().includes("forbidden") || msg.toLowerCase().includes("elevation")) setNeedsOverride(true);
      else toast(msg, "error");
    } finally { setIsSubmitting(false); }
  }

  if (needsOverride) {
    return <PinOverrideModal permission="order:cancel" actionLabel="Cancel order" onSuccess={(token) => handleCancel(token)} onClose={() => setNeedsOverride(false)} />;
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 500, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <XCircle size={18} color="var(--c-warning)" />
            </div>
            <div>
              <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Cancel Order</div>
              <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>
                #{orderId.slice(-8)} · PKR {orderTotal.toLocaleString("en-PK")}
              </div>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {/* Warning */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-4)" }}>
          <AlertTriangle size={14} color="var(--c-warning)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-warning)", fontWeight: 500 }}>Kitchen has been notified. Stock will be reversed for cancelled items.</span>
        </div>

        {/* Items */}
        <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Select Items to Cancel</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", marginBottom: "var(--space-4)" }}>
          {items.map((item) => {
            const selected = selectedItemIds.has(item.id);
            return (
              <button key={item.id} type="button" onClick={() => toggleItem(item.id)}
                style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${selected ? "var(--c-danger)" : "var(--c-border)"}`, background: selected ? "var(--c-danger-bg)" : "var(--c-surface-2)", cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
              >
                <div style={{ width: 18, height: 18, borderRadius: "var(--radius-sm)", border: `1.5px solid ${selected ? "var(--c-danger)" : "var(--c-border)"}`, background: selected ? "var(--c-danger)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {selected && <Check size={11} color="#fff" strokeWidth={3} />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)" }}>{item.name} × {item.qty}</div>
                  <div style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)", marginTop: 2 }}>
                    Kitchen: <span style={{ color: KITCHEN_STATUS_COLOR[item.kitchen_status ?? "pending"] }}>{item.kitchen_status ?? "pending"}</span>
                  </div>
                </div>
                <span style={{ fontSize: "var(--fs-standard)", fontWeight: 700, color: "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  PKR {item.line_total.toLocaleString("en-PK")}
                </span>
              </button>
            );
          })}
        </div>

        {/* Reason */}
        <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Cancel Reason</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", marginBottom: "var(--space-3)" }}>
          {CANCEL_REASONS.map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)}
              style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${reason === r ? "var(--c-primary)" : "var(--c-border)"}`, background: reason === r ? "var(--c-info-bg)" : "var(--c-surface-2)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontWeight: reason === r ? 600 : 400, cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
            >{r}</button>
          ))}
        </div>
        {reason === "Other" && (
          <textarea value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Describe the reason…" rows={3}
            style={{ width: "100%", padding: "8px 12px", marginBottom: "var(--space-3)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", fontFamily: "inherit", resize: "vertical" }}
          />
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-4)" }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Abort</button>
          <button className="btn btn-danger" style={{ flex: 2 }}
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0}
            onClick={() => handleCancel()}
          >
            <XCircle size={14} />
            {isSubmitting ? "Processing…" : `Cancel ${selectedItemIds.size} Item${selectedItemIds.size !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
