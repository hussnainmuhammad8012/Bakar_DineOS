/**
 * EditLockBanner — POS Operational Workflow §12.9
 * Shows who is currently editing an order, lock expiry countdown,
 * and allows takeover request.
 */
import React, { useState, useEffect } from "react";
import { Lock, Clock, ShieldAlert } from "lucide-react";
import { useToast } from "../hooks/useToast.ts";

interface EditLock {
  order_id: string;
  holder_name: string;
  holder_id: string;
  expires_at: string;
  is_ours: boolean;
}

interface EditLockBannerProps {
  lock: EditLock | null;
  onRequestTakeover?: () => void;
}

export default function EditLockBanner({ lock, onRequestTakeover }: EditLockBannerProps) {
  const { toast } = useToast();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    if (!lock) return;
    const update = () => {
      const ms = new Date(lock.expires_at).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    update();
    const handle = setInterval(update, 1000);
    return () => clearInterval(handle);
  }, [lock]);

  if (!lock || lock.is_ours) return null;

  const expired = secondsLeft <= 0;
  const urgentColor = expired ? "var(--c-danger)" : "var(--c-warning)";
  const urgentBg = expired ? "var(--c-danger-bg)" : "var(--c-warning-bg)";
  const urgentBorder = expired ? "rgba(239,68,68,0.2)" : "rgba(245,158,11,0.2)";

  async function handleTakeover() {
    setIsRequesting(true);
    try {
      await window.pos.invoke("pos:order:edit_lock:takeover" as any, { order_id: lock!.order_id });
      toast("Takeover request sent", "info");
      onRequestTakeover?.();
    } catch (err: any) {
      toast(err.message ?? "Takeover failed", "error");
    } finally {
      setIsRequesting(false);
    }
  }

  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "6px 16px", background: urgentBg,
      borderBottom: `1px solid ${urgentBorder}`,
      color: urgentColor, fontSize: "var(--fs-secondary)", fontWeight: 600,
      flexShrink: 0,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        {expired ? <ShieldAlert size={14} /> : <Lock size={14} />}
        <span>
          {expired
            ? `Lock expired — ${lock.holder_name} was editing this order`
            : `${lock.holder_name} is editing this order`}
        </span>
        {!expired && (
          <span style={{
            display: "flex", alignItems: "center", gap: 4,
            fontVariantNumeric: "tabular-nums", fontWeight: 700,
            color: secondsLeft <= 10 ? "var(--c-danger)" : urgentColor,
          }}>
            <Clock size={12} />
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      <button
        onClick={handleTakeover}
        disabled={isRequesting}
        className="btn btn-secondary"
        style={{
          height: '22px', fontSize: 'var(--fs-label)',
          borderColor: urgentBorder, color: urgentColor,
          opacity: isRequesting ? 0.6 : 1,
        }}
      >
        {isRequesting ? "Requesting..." : expired ? "Take Over" : "Request Takeover"}
      </button>
    </div>
  );
}
