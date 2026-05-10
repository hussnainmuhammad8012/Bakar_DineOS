/**
 * VoidModal — POS Operational Workflow §12A.1
 *
 * Pre-kitchen order void workflow.
 * Requires manager elevation if order has progressed past a configurable threshold.
 */
import React, { useState } from "react";
import { useToast } from "../hooks/useToast.ts";
import PinOverrideModal from "./PinOverrideModal.tsx";

interface VoidModalProps {
  orderId: string;
  orderTotal: number;
  items: { id: string; name: string; qty: number; line_total: number }[];
  onVoid: (reason: string, overrideToken?: string) => void;
  onClose: () => void;
}

const VOID_REASONS = [
  "Customer changed mind",
  "Wrong item ordered",
  "Duplicate order",
  "Kitchen cannot prepare",
  "Customer left",
  "Other",
];

export default function VoidModal({ orderId, orderTotal, items, onVoid, onClose }: VoidModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;

  async function handleVoid(overrideToken?: string) {
    if (!selectedReason || selectedReason.length < 3) {
      toast("Please provide a reason (min 3 characters)", "warning");
      return;
    }
    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:void", {
        order_id: orderId,
        reason: selectedReason,
        ...(overrideToken ? { override_token: overrideToken } : {}),
      });
      toast("Order voided successfully", "success");
      onVoid(selectedReason, overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Void failed";
      if (msg.includes("403") || msg.toLowerCase().includes("forbidden") || msg.toLowerCase().includes("elevation")) {
        setNeedsOverride(true);
      } else {
        toast(msg, "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (needsOverride) {
    return (
      <PinOverrideModal
        permission="order:void"
        actionLabel="Void order"
        onSuccess={(token) => handleVoid(token)}
        onClose={() => setNeedsOverride(false)}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Void Order"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.7)", zIndex: 600,
        display: "flex", alignItems: "center", justifyContent: "center",
        backdropFilter: "blur(2px)",
      }}
    >
      <div
        style={{
          background: "var(--c-surface, #1A1D27)",
          border: "1px solid var(--c-border-strong, #3D4360)",
          borderRadius: "var(--radius-xl, 20px)",
          boxShadow: "var(--shadow-modal, 0 24px 64px rgba(0,0,0,0.7))",
          padding: 28,
          width: 480,
          maxWidth: "95vw",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "var(--fs-lg, 20px)", fontWeight: 700, color: "var(--c-text-primary, #F0F2F8)" }}>
              🗑️ Void Order
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "var(--fs-sm, 13px)", color: "var(--c-text-muted, #8891AA)" }}>
              Order {orderId.slice(-8)} · {items.length} item{items.length !== 1 ? "s" : ""} · PKR {orderTotal.toLocaleString("en-PK", { minimumFractionDigits: 2 })}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--c-text-muted, #8891AA)", fontSize: 20, lineHeight: 1, padding: 4 }}
          >
            ×
          </button>
        </div>

        {/* Warning */}
        <div style={{
          padding: "12px 16px",
          background: "rgba(220,38,38,0.1)",
          border: "1px solid var(--c-status-error, #DC2626)",
          borderRadius: "var(--radius-md, 12px)",
          marginBottom: 20,
        }}>
          <p style={{ margin: 0, fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-error, #DC2626)", fontWeight: 600 }}>
            ⚠ This will permanently remove the order before it reaches the kitchen.
          </p>
        </div>

        {/* Reason selection */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Void Reason
          </label>
          {VOID_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: reason === r ? "2px solid var(--c-action-primary, #1F7A4D)" : "1px solid var(--c-border, #2E3347)",
                background: reason === r ? "rgba(31,122,77,0.12)" : "var(--c-surface-2, #22263A)",
                color: "var(--c-text-primary, #F0F2F8)",
                fontSize: "var(--fs-sm, 13px)",
                fontWeight: 600,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              {r}
            </button>
          ))}
        </div>

        {reason === "Other" && (
          <textarea
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            placeholder="Describe the reason…"
            rows={3}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 8,
              background: "var(--c-surface-2, #22263A)",
              border: "1px solid var(--c-border, #2E3347)",
              color: "var(--c-text-primary, #F0F2F8)",
              fontSize: "var(--fs-sm, 13px)",
              fontFamily: "inherit",
              resize: "vertical",
              marginBottom: 20,
            }}
          />
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              flex: 1, minHeight: 48, borderRadius: 10,
              background: "var(--c-surface-2, #22263A)",
              border: "1px solid var(--c-border, #2E3347)",
              color: "var(--c-text-secondary, #C5CAD8)",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 600, cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3}
            onClick={() => handleVoid()}
            style={{
              flex: 2, minHeight: 48, borderRadius: 10,
              background: "var(--c-status-error, #DC2626)",
              border: "none", color: "#fff",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 700,
              cursor: isSubmitting || !selectedReason ? "not-allowed" : "pointer",
              opacity: (isSubmitting || !selectedReason || selectedReason.length < 3) ? 0.5 : 1,
            }}
          >
            {isSubmitting ? "⏳ Processing…" : "🗑️ Confirm Void"}
          </button>
        </div>
      </div>
    </div>
  );
}
