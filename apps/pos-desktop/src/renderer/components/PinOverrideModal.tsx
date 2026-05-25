import React, { useState, useEffect, useRef } from "react";
import { User, Lock, X, ShieldAlert, Check } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";

interface Manager { id: string; full_name: string; display_name: string | null; avatar_url: string | null; }

interface PinOverrideModalProps {
  permission: string;
  actionLabel?: string | undefined;
  onSuccess: (overrideToken: string) => void;
  onClose: () => void;
}

export default function PinOverrideModal({ permission, actionLabel = "Perform Action", onSuccess, onClose }: PinOverrideModalProps) {
  const { toast } = useToast();
  const pinRef = useRef<HTMLInputElement>(null);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [selectedManagerId, setSelectedManagerId] = useState("");
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingManagers, setIsLoadingManagers] = useState(true);

  useEffect(() => {
    async function fetchManagers() {
      setIsLoadingManagers(true);
      try {
        const data = await window.pos.invoke("pos:users:get_managers_on_shift" as any, undefined);
        setManagers((data as Manager[]) ?? []);
        if ((data as Manager[]).length === 1) setSelectedManagerId((data as Manager[])[0]!.id);
      } catch (err: any) {
        toast(`Could not load managers: ${err.message}`, "error");
      } finally { setIsLoadingManagers(false); }
    }
    fetchManagers();
  }, []);

  useEffect(() => { if (selectedManagerId && pinRef.current) pinRef.current.focus(); }, [selectedManagerId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedManagerId) { toast("Select a manager", "warning"); return; }
    if (pin.length !== 4 || !/^[0-9]+$/.test(pin)) { toast("Manager PIN must be exactly 4 digits", "warning"); return; }
    if (reason.trim().length < 5) { toast("Reason must be at least 5 characters", "warning"); return; }

    setIsLoading(true);
    try {
      const result = await window.pos.invoke("pos:users:pin_override", { permission_key: permission, manager_user_id: selectedManagerId, manager_pin: pin, reason: reason.trim() });
      onSuccess((result as any).override_token);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? "Override failed";
      if (msg.includes("403") || msg.toLowerCase().includes("forbidden")) toast("Incorrect PIN or insufficient permissions", "error");
      else toast(msg, "error");
      setPin("");
      pinRef.current?.focus();
    } finally { setIsLoading(false); }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", padding: "var(--space-5)", width: 420, maxWidth: "95vw" }} onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: "var(--c-warning-bg)", border: "1px solid rgba(245,158,11,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Lock size={18} color="var(--c-warning)" />
            </div>
            <div>
              <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>Manager Approval</div>
              <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: 2 }}>{actionLabel} requires authorization</div>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          {/* Managers */}
          <div>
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
                      style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", border: `1px solid ${selected ? "var(--c-primary)" : "var(--c-border)"}`, background: selected ? "var(--c-info-bg)" : "var(--c-surface-2)", cursor: "pointer", textAlign: "left", transition: "all var(--motion-fast)" }}
                    >
                      <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--c-surface-3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
                        {mgr.avatar_url ? <img src={mgr.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <User size={14} color="var(--c-text-secondary)" />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: "var(--c-text-primary)" }}>{mgr.display_name ?? mgr.full_name}</div>
                        <div style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)" }}>Manager</div>
                      </div>
                      {selected && <Check size={16} color="var(--c-primary)" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* PIN */}
          <div>
            <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Manager PIN</div>
            <div style={{ position: "relative" }}>
              <Lock size={13} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
              <input ref={pinRef} type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Enter 4-digit PIN" disabled={!selectedManagerId}
                style={{ width: "100%", padding: "8px 12px 8px 32px", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-section)", letterSpacing: pin ? "0.3em" : "normal", opacity: !selectedManagerId ? 0.5 : 1 }}
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <div className="text-label" style={{ marginBottom: "var(--space-2)" }}>Reason <span style={{ color: "var(--c-text-muted)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(required)</span></div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this action needed?" rows={2}
              style={{ width: "100%", padding: "8px 12px", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", resize: "vertical", fontFamily: "inherit" }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: "var(--space-2)" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isLoading || !selectedManagerId || pin.length !== 4 || !/^[0-9]+$/.test(pin) || reason.trim().length < 5} style={{ flex: 2 }}>
              <ShieldAlert size={14} />
              {isLoading ? "Verifying…" : "Authorize"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
