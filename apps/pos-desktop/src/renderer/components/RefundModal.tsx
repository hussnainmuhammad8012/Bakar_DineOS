/**
 * RefundModal — POS Operational Workflow §12.13
 *
 * Post-payment refund with original-tender enforcement.
 * Cross-tender refunds block and require dual-manager approval.
 */
import React, { useState } from "react";
import { useToast } from "../hooks/useToast.ts";
import PinOverrideModal from "./PinOverrideModal.tsx";

interface RefundItem {
  id: string;
  name: string;
  qty: number;
  line_total: number;
}

interface TenderInfo {
  method: string;
  amount: number;
}

interface RefundModalProps {
  orderId: string;
  orderTotal: number;
  items: RefundItem[];
  originalTenders: TenderInfo[];
  onRefund: (reason: string, refundTenders: TenderInfo[], itemIds: string[], overrideToken?: string) => void;
  onClose: () => void;
}

const REFUND_REASONS = [
  "Customer complaint",
  "Quality issue",
  "Wrong item served",
  "Overcharged",
  "Customer changed mind",
  "Other",
];

export default function RefundModal({ orderId, orderTotal, items, originalTenders, onRefund, onClose }: RefundModalProps) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set(items.map((i) => i.id)));
  const [refundTenders, setRefundTenders] = useState<TenderInfo[]>(
    originalTenders.map((t) => ({ method: t.method, amount: 0 }))
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);

  const selectedReason = reason === "Other" ? customReason.trim() : reason;

  const selectedItemsTotal = items
    .filter((i) => selectedItemIds.has(i.id))
    .reduce((sum, i) => sum + i.line_total, 0);

  const refundTotal = refundTenders.reduce((sum, t) => sum + t.amount, 0);

  // Detect cross-tender refund (refunding to a different method than original)
  const isCrossTender = refundTenders.some((rt) => {
    const original = originalTenders.find((ot) => ot.method === rt.method);
    // If there's a non-zero refund to a method that wasn't in original, it's cross-tender
    return rt.amount > 0 && !original;
  });

  function toggleItem(id: string) {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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
    if (!selectedReason || selectedReason.length < 3) {
      toast("Please provide a reason (min 3 characters)", "warning");
      return;
    }
    if (selectedItemIds.size === 0) {
      toast("Select at least one item to refund", "warning");
      return;
    }
    if (Math.abs(refundTotal - selectedItemsTotal) > 0.01) {
      toast(`Refund total (${fmt(refundTotal)}) must equal selected items total (${fmt(selectedItemsTotal)})`, "warning");
      return;
    }
    if (isCrossTender && !overrideToken) {
      setNeedsOverride(true);
      toast("Cross-tender refund requires dual-manager approval", "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      await window.pos.invoke("pos:order:refund", {
        order_id: orderId,
        reason: selectedReason,
        item_ids: Array.from(selectedItemIds),
        refund_tenders: refundTenders.filter((t) => t.amount > 0),
        override_token: overrideToken ?? null,
      });
      toast("Refund processed successfully", "success");
      onRefund(selectedReason, refundTenders.filter((t) => t.amount > 0), Array.from(selectedItemIds), overrideToken);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Refund failed";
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
        permission="order:refund"
        actionLabel={isCrossTender ? "Cross-tender refund" : "Process refund"}
        onSuccess={(token) => handleRefund(token)}
        onClose={() => setNeedsOverride(false)}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Process Refund"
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
          width: 560,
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
              ↩️ Process Refund
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "var(--fs-sm, 13px)", color: "var(--c-text-muted, #8891AA)" }}>
              Order {orderId.slice(-8)} · Original: {fmt(orderTotal)}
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

        {/* Cross-tender warning */}
        {isCrossTender && (
          <div style={{
            padding: "12px 16px",
            background: "rgba(220,38,38,0.1)",
            border: "1px solid var(--c-status-error, #DC2626)",
            borderRadius: "var(--radius-md, 12px)",
            marginBottom: 16,
          }}>
            <p style={{ margin: 0, fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-error, #DC2626)", fontWeight: 600 }}>
              ⚠ Cross-tender refund detected. Manager approval required.
            </p>
          </div>
        )}

        {/* Item selector */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 10 }}>
            Items to Refund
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
                  border: selectedItemIds.has(item.id) ? "2px solid var(--c-action-primary, #1F7A4D)" : "1px solid var(--c-border, #2E3347)",
                  background: selectedItemIds.has(item.id) ? "rgba(31,122,77,0.12)" : "var(--c-surface-2, #22263A)",
                  color: "var(--c-text-primary, #F0F2F8)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span style={{
                  width: 20, height: 20, borderRadius: 4,
                  border: `2px solid ${selectedItemIds.has(item.id) ? "var(--c-action-primary, #1F7A4D)" : "var(--c-border, #2E3347)"}`,
                  background: selectedItemIds.has(item.id) ? "var(--c-action-primary, #1F7A4D)" : "transparent",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  flexShrink: 0,
                }}>
                  {selectedItemIds.has(item.id) && <span style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>✓</span>}
                </span>
                <span style={{ flex: 1, fontSize: "var(--fs-sm, 13px)", fontWeight: 600 }}>
                  {item.name} × {item.qty}
                </span>
                <span style={{ fontSize: "var(--fs-sm, 13px)", fontWeight: 700, color: "var(--c-action-money, #C49A2A)", fontVariantNumeric: "tabular-nums" }}>
                  {fmt(item.line_total)}
                </span>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 8, textAlign: "right", fontSize: "var(--fs-sm, 13px)", fontWeight: 700, color: "var(--c-text-primary, #F0F2F8)" }}>
            Selected Total: <span style={{ color: "var(--c-action-money, #C49A2A)" }}>{fmt(selectedItemsTotal)}</span>
          </div>
        </div>

        {/* Refund tenders */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 10 }}>
            Refund Tenders
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {originalTenders.map((t, idx) => (
              <div key={idx} style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid var(--c-border, #2E3347)",
                background: "var(--c-surface-2, #22263A)",
              }}>
                <span style={{ fontSize: "var(--fs-sm, 13px)", fontWeight: 600, flex: 1, color: "var(--c-text-primary, #F0F2F8)" }}>
                  {t.method}
                </span>
                <span style={{ fontSize: "var(--fs-xs, 11px)", color: "var(--c-text-muted, #8891AA)" }}>
                  Orig: {fmt(t.amount)}
                </span>
                <input
                  type="number"
                  min={0}
                  max={t.amount}
                  step={0.01}
                  value={refundTenders[idx]?.amount ?? 0}
                  onChange={(e) => updateRefundTender(idx, Number(e.target.value))}
                  style={{
                    width: 100,
                    padding: "6px 10px",
                    borderRadius: 6,
                    background: "var(--c-surface-3, #2A2F45)",
                    border: "1px solid var(--c-border, #2E3347)",
                    color: "var(--c-text-primary, #F0F2F8)",
                    fontSize: "var(--fs-sm, 13px)",
                    fontWeight: 700,
                    textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                  }}
                />
              </div>
            ))}
          </div>
          <div style={{ marginTop: 8, textAlign: "right", fontSize: "var(--fs-sm, 13px)", fontWeight: 700, color: "var(--c-text-primary, #F0F2F8)" }}>
            Refund Total: <span style={{ color: refundTotal === selectedItemsTotal ? "var(--c-status-open, #22C55E)" : "var(--c-status-error, #DC2626)" }}>{fmt(refundTotal)}</span>
          </div>
        </div>

        {/* Reason */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Refund Reason
          </label>
          {REFUND_REASONS.map((r) => (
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
            disabled={isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0 || refundTotal !== selectedItemsTotal}
            onClick={() => handleRefund()}
            style={{
              flex: 2, minHeight: 48, borderRadius: 10,
              background: "var(--c-status-error, #DC2626)",
              border: "none", color: "#fff",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 700,
              cursor: isSubmitting ? "not-allowed" : "pointer",
              opacity: (isSubmitting || !selectedReason || selectedReason.length < 3 || selectedItemIds.size === 0 || refundTotal !== selectedItemsTotal) ? 0.5 : 1,
            }}
          >
            {isSubmitting ? "⏳ Processing…" : `↩️ Refund ${fmt(refundTotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function fmt(n: number) {
  return `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
}
