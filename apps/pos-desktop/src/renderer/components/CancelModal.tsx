/**
 * CancelModal — POS Operational Workflow §12A.2
 *
 * Post-kitchen, pre-payment cancellation with per-item kitchen status and stock reversal.
 * Requires manager elevation.
 */
import React, { useState } from "react";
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

const CANCEL_REASONS = [
  "Customer complaint",
  "Quality issue",
  "Wait time too long",
  "Wrong order prepared",
  "Customer left",
  "Other",
];

export default function CancelModal({ orderId, orderTotal, items, onCancel, onClose }: CancelModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set(items.map((i) => i.id)));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;

  function toggleItem(id: string) {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCancel(overrideToken?: string) {
    if (!selectedReason || selectedReason.length < 3) {
      toast("Please provide a reason (min 3 characters)", "warning");
      return;
    }
    if (selectedItemIds.size === 0) {
      toast("Select at least one item to cancel", "warning");
      return;
    }
    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:cancel", {
        order_id: orderId,
        reason: selectedReason,
        item_ids: Array.from(selectedItemIds),
        override_token: overrideToken ?? null,
      });
      toast("Order cancelled successfully", "success");
      onCancel(selectedReason, Array.from(selectedItemIds), overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Cancel failed";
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
        permission="order:cancel"
        actionLabel="Cancel order"
        onSuccess={(token) => handleCancel(token)}
        onClose={() => setNeedsOverride(false)}
      />
    );
  }

  const statusColor: Record<string, string> = {
    pending: "var(--c-status-busy, #F59E0B)",
    preparing: "var(--c-status-print, #0EA5E9)",
    ready: "var(--c-status-open, #22C55E)",
    served: "var(--c-text-muted, #8891AA)",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cancel Order"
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
          width: 520,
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
              ❌ Cancel Order
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "var(--fs-sm, 13px)", color: "var(--c-text-muted, #8891AA)" }}>
              Order {orderId.slice(-8)} · PKR {orderTotal.toLocaleString("en-PK", { minimumFractionDigits: 2 })}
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
          background: "rgba(245,158,11,0.1)",
          border: "1px solid var(--c-status-busy, #F59E0B)",
          borderRadius: "var(--radius-md, 12px)",
          marginBottom: 20,
        }}>
          <p style={{ margin: 0, fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-busy, #F59E0B)", fontWeight: 600 }}>
            ⚠ Kitchen has been notified. Stock will be reversed for cancelled items.
          </p>
        </div>

        {/* Item selector */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 10 }}>
            Select Items to Cancel
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: selectedItemIds.has(item.id) ? "2px solid var(--c-status-error, #DC2626)" : "1px solid var(--c-border, #2E3347)",
                  background: selectedItemIds.has(item.id) ? "rgba(220,38,38,0.1)" : "var(--c-surface-2, #22263A)",
                  color: "var(--c-text-primary, #F0F2F8)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span style={{
                  width: 20, height: 20, borderRadius: 4,
                  border: `2px solid ${selectedItemIds.has(item.id) ? "var(--c-status-error, #DC2626)" : "var(--c-border, #2E3347)"}`,
                  background: selectedItemIds.has(item.id) ? "var(--c-status-error, #DC2626)" : "transparent",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  flexShrink: 0,
                }}>
                  {selectedItemIds.has(item.id) && <span style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>✓</span>}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "var(--fs-sm, 13px)", fontWeight: 600 }}>
                    {item.name} × {item.qty}
                  </div>
                  <div style={{ fontSize: "var(--fs-xs, 11px)", color: "var(--c-text-muted, #8891AA)", marginTop: 2 }}>
                    Kitchen: <span style={{ color: statusColor[item.kitchen_status ?? "pending"] ?? "var(--c-text-muted)" }}>{item.kitchen_status ?? "pending"}</span>
                  </div>
                </div>
                <span style={{ fontSize: "var(--fs-sm, 13px)", fontWeight: 700, color: "var(--c-action-money, #C49A2A)", fontVariantNumeric: "tabular-nums" }}>
                  PKR {item.line_total.toLocaleString("en-PK", { minimumFractionDigits: 2 })}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Reason */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Cancel Reason
          </label>
          {CANCEL_REASONS.map((r) => (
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
            Abort
          </button>
          <button
            type="button"
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0}
            onClick={() => handleCancel()}
            style={{
              flex: 2, minHeight: 48, borderRadius: 10,
              background: "var(--c-status-error, #DC2626)",
              border: "none", color: "#fff",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 700,
              cursor: isSubmitting ? "not-allowed" : "pointer",
              opacity: (isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0) ? 0.5 : 1,
            }}
          >
            {isSubmitting ? "⏳ Processing…" : `❌ Cancel ${selectedItemIds.size} Item${selectedItemIds.size !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
