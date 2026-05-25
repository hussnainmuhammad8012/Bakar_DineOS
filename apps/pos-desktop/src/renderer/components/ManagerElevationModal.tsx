import React, { useState, useEffect } from "react";
import { ShieldAlert, User, Lock, X, CheckCircle } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";

interface Manager { id: string; full_name: string; display_name: string | null; }

interface ManagerElevationModalProps {
  scope: string;
  actionLabel: string;
  onSuccess: (token: string) => void;
  onClose: () => void;
}

export default function ManagerElevationModal({ scope, actionLabel, onSuccess, onClose }: ManagerElevationModalProps) {
  const { toast } = useToast();
  const [managers, setManagers] = useState<Manager[]>([]);
  const [selectedManagerId, setSelectedManagerId] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [reason, setReason] = useState("");
  const [isLoadingManagers, setIsLoadingManagers] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    async function fetchManagers() {
      setIsLoadingManagers(true);
      try {
        const data = await window.pos.invoke("pos:users:get_managers_on_shift" as any, undefined);
        setManagers((data as Manager[]) ?? []);
      } catch (err: any) {
        toast(`Could not load managers: ${err.message}`, "error");
      } finally {
        setIsLoadingManagers(false);
      }
    }
    fetchManagers();
  }, []);

  async function handleRequest() {
    if (!selectedManagerId) { toast("Select a manager", "warning"); return; }
    if (managerPin.length !== 4 || !/^[0-9]+$/.test(managerPin)) { toast("Manager PIN must be exactly 4 digits", "warning"); return; }
    if (reason.trim().length < 5) { toast("Reason must be at least 5 characters", "warning"); return; }
    setIsRequesting(true);
    try {
      const result = await window.pos.invoke("pos:elevation:request" as any, { manager_user_id: selectedManagerId, manager_pin: managerPin, scope, reason: reason.trim() });
      const token = (result as any)?.token;
      if (token) { toast("Elevation approved", "success"); onSuccess(token); onClose(); }
      else { toast("Elevation denied or expired", "error"); }
    } catch (err: any) {
      toast(err.message?.toLowerCase().includes("forbidden") ? "Incorrect PIN or insufficient permissions" : (err.message ?? "Elevation failed"), "error");
      setManagerPin("");
    } finally { setIsRequesting(false); }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 700 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 420, maxWidth: "95vw" }} onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <ShieldAlert size={18} color="var(--c-warning)" />
            </div>
            <div>
              <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Manager Elevation</div>
              <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>{actionLabel} requires approval</div>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {/* Scope badge */}
        <div style={{ marginBottom: "var(--space-4)" }}>
          <span style={{ background: "var(--c-info-bg)", color: "var(--c-info)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: "var(--radius-pill)", padding: "2px 10px", fontSize: "var(--fs-label)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {scope}
          </span>
        </div>

        {/* Manager selector */}
        <div style={{ marginBottom: "var(--space-3)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Manager on Shift</div>
          {isLoadingManagers ? (
            <div style={{ padding: "var(--space-3)", background: "var(--c-surface-2)", borderRadius: "var(--radius-md)", color: "var(--c-text-muted)", fontSize: "var(--fs-secondary)" }}>Loading managers…</div>
          ) : managers.length === 0 ? (
            <div style={{ padding: "var(--space-3)", background: "var(--c-danger-bg)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "var(--radius-md)", color: "var(--c-danger)", fontSize: "var(--fs-secondary)" }}>No managers currently on shift</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
              {managers.map((mgr) => {
                const selected = selectedManagerId === mgr.id;
                return (
                  <button key={mgr.id} type="button" onClick={() => setSelectedManagerId(mgr.id)}
                    style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${selected ? "var(--c-primary)" : "var(--c-border)"}`, background: selected ? "var(--c-info-bg)" : "var(--c-surface-2)", cursor: "pointer", transition: "all var(--motion-fast)" }}
                  >
                    <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--c-surface-3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <User size={14} color="var(--c-text-secondary)" />
                    </div>
                    <div style={{ flex: 1, textAlign: "left" }}>
                      <div style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)" }}>{mgr.display_name ?? mgr.full_name}</div>
                      <div style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)" }}>Manager</div>
                    </div>
                    {selected && <CheckCircle size={16} color="var(--c-primary)" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* PIN */}
        <div style={{ marginBottom: "var(--space-3)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Manager PIN</div>
          <div style={{ position: "relative" }}>
            <Lock size={13} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
            <input
              type="password" inputMode="numeric" maxLength={4}
              value={managerPin} onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Enter 4-digit PIN" disabled={!selectedManagerId}
              style={{ width: "100%", padding: "8px 12px 8px 32px", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-section)", letterSpacing: managerPin ? "0.3em" : "normal", opacity: !selectedManagerId ? 0.5 : 1 }}
            />
          </div>
        </div>

        {/* Reason */}
        <div style={{ marginBottom: "var(--space-4)" }}>
          <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Reason <span style={{ color: "var(--c-text-muted)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(required)</span></div>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this elevation needed?" rows={2}
            style={{ width: "100%", padding: "8px 12px", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", resize: "vertical", fontFamily: "inherit" }}
          />
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
          <button className="btn btn-primary" style={{ flex: 2 }}
            disabled={isRequesting || !selectedManagerId || managerPin.length !== 4 || !/^[0-9]+$/.test(managerPin) || reason.trim().length < 5}
            onClick={handleRequest}
          >
            <ShieldAlert size={14} />
            {isRequesting ? "Verifying…" : "Request Elevation"}
          </button>
        </div>
      </div>
    </div>
  );
}
