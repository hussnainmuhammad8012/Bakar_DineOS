import React from "react";
import { AlertTriangle, FileDiff, DatabaseZap } from "lucide-react";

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

export default function OrderVersionConflictModal({ orderId, conflicts, onResubmit, onDiscard, onClose }: OrderVersionConflictModalProps) {
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 650 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 500, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-3)", marginBottom: "var(--space-4)" }}>
          <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <AlertTriangle size={18} color="var(--c-warning)" />
          </div>
          <div>
            <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Order Updated Remotely</div>
            <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>Order #{orderId.slice(-8)} was modified while you were editing.</div>
          </div>
        </div>

        {/* Warning */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-4)" }}>
          <AlertTriangle size={14} color="var(--c-warning)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: "var(--fs-secondary)", color: "var(--c-warning)", fontWeight: 500 }}>Review the changes below and choose how to proceed.</span>
        </div>

        {/* Conflicts */}
        {conflicts.length > 0 ? (
          <div style={{ marginBottom: "var(--space-4)" }}>
            <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Changed Fields</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              {conflicts.map((c, i) => (
                <div key={i} style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "var(--space-2)" }}>{c.field}</div>
                  <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)", marginBottom: 2 }}>Your version</div>
                      <div style={{ fontSize: "var(--fs-standard)", color: "var(--c-danger)", fontWeight: 600, wordBreak: "break-word" }}>{c.localValue}</div>
                    </div>
                    <FileDiff size={14} color="var(--c-text-muted)" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)", marginBottom: 2 }}>Remote version</div>
                      <div style={{ fontSize: "var(--fs-standard)", color: "var(--c-success)", fontWeight: 600, wordBreak: "break-word" }}>{c.remoteValue}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ padding: "var(--space-3)", background: "var(--c-surface-2)", borderRadius: "var(--radius-md)", marginBottom: "var(--space-4)", fontSize: "var(--fs-standard)", color: "var(--c-text-muted)", textAlign: "center" }}>
            No detailed diff available. The order was updated on the server.
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button className="btn btn-secondary" onClick={() => { onDiscard(); onClose(); }} style={{ flex: 1 }}>Discard My Changes</button>
          <button className="btn btn-primary" onClick={() => { onResubmit(); onClose(); }} style={{ flex: 2 }}>
            <DatabaseZap size={14} /> Force Resubmit
          </button>
        </div>
      </div>
    </div>
  );
}
