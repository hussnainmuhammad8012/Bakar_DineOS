/**
 * OrderVersionConflictModal — POS Operational Workflow §12.9
 *
 * Prompt displayed when another user updates an order while the current
 * cashier is editing it. Shows the remote changes and offers to resubmit.
 */
import React from "react";

interface ConflictItem {
  field: string;
  localValue: string;
  remoteValue: string;
}

interface OrderVersionConflictModalProps {
  orderId: string;
  conflicts: ConflictItem[];
  onResubmit: () => void;
  onDiscard: () => void;
  onClose: () => void;
}

export default function OrderVersionConflictModal({
  orderId,
  conflicts,
  onResubmit,
  onDiscard,
  onClose,
}: OrderVersionConflictModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Order Version Conflict"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.7)", zIndex: 650,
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
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 24 }}>⚠️</span>
          <div>
            <h3 style={{ margin: 0, fontSize: "var(--fs-lg, 20px)", fontWeight: 700, color: "var(--c-text-primary, #F0F2F8)" }}>
              Order Updated by Another User
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "var(--fs-sm, 13px)", color: "var(--c-text-muted, #8891AA)" }}>
              Order {orderId.slice(-8)} was modified while you were editing.
            </p>
          </div>
        </div>

        {/* Warning box */}
        <div style={{
          padding: "12px 16px",
          background: "rgba(245,158,11,0.1)",
          border: "1px solid var(--c-status-busy, #F59E0B)",
          borderRadius: "var(--radius-md, 12px)",
          marginBottom: 20,
        }}>
          <p style={{ margin: 0, fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-busy, #F59E0B)", fontWeight: 600 }}>
            Review the changes below and choose whether to keep your edits or accept the remote version.
          </p>
        </div>

        {/* Conflicts table */}
        {conflicts.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 10 }}>
              Changed Fields
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {conflicts.map((c, i) => (
                <div key={i} style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--c-surface-2, #22263A)",
                  border: "1px solid var(--c-border, #2E3347)",
                }}>
                  <div style={{ fontSize: "var(--fs-xs, 11px)", fontWeight: 700, color: "var(--c-text-disabled, #5A6175)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
                    {c.field}
                  </div>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "var(--fs-xs, 11px)", color: "var(--c-text-muted, #8891AA)", marginBottom: 2 }}>Your version</div>
                      <div style={{ fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-error, #DC2626)", fontWeight: 600, wordBreak: "break-word" }}>{c.localValue}</div>
                    </div>
                    <span style={{ fontSize: 16, color: "var(--c-text-muted, #8891AA)" }}>→</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "var(--fs-xs, 11px)", color: "var(--c-text-muted, #8891AA)", marginBottom: 2 }}>Remote version</div>
                      <div style={{ fontSize: "var(--fs-sm, 13px)", color: "var(--c-status-open, #22C55E)", fontWeight: 600, wordBreak: "break-word" }}>{c.remoteValue}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {conflicts.length === 0 && (
          <div style={{
            padding: "12px 16px",
            background: "var(--c-surface-2, #22263A)",
            borderRadius: "var(--radius-md, 12px)",
            marginBottom: 20,
            fontSize: "var(--fs-sm, 13px)",
            color: "var(--c-text-muted, #8891AA)",
          }}>
            No detailed diff available. The order was updated on the server.
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => { onDiscard(); onClose(); }}
            style={{
              flex: 1, minHeight: 48, borderRadius: 10,
              background: "var(--c-surface-2, #22263A)",
              border: "1px solid var(--c-border, #2E3347)",
              color: "var(--c-text-secondary, #C5CAD8)",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 600, cursor: "pointer",
            }}
          >
            Discard My Changes
          </button>
          <button
            type="button"
            onClick={() => { onResubmit(); onClose(); }}
            style={{
              flex: 2, minHeight: 48, borderRadius: 10,
              background: "var(--c-action-primary, #1F7A4D)",
              border: "none", color: "#fff",
              fontSize: "var(--fs-sm, 13px)", fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Keep My Changes & Resubmit
          </button>
        </div>
      </div>
    </div>
  );
}
