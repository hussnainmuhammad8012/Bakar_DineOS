/**
 * EditLockBanner — POS Operational Workflow §12.9
 *
 * Shows who is currently editing an order, lock expiry countdown,
 * and allows takeover request.
 */
import React, { useState, useEffect } from "react";
import { useToast } from "../hooks/useToast.ts";

interface EditLock {
  order_id: string;
  holder_name: string;
  holder_id: string;
  expires_at: string; // ISO timestamp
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
    const currentLock = lock;
    if (!currentLock) return;
    const update = () => {
      const ms = new Date(currentLock.expires_at).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    update();
    const handle = setInterval(update, 1000);
    return () => clearInterval(handle);
  }, [lock]);

  if (!lock || lock.is_ours) return null;
  const currentLock = lock;

  const expired = secondsLeft <= 0;

  async function handleTakeover() {
    setIsRequesting(true);
    try {
      await window.pos.invoke("pos:order:edit_lock:takeover" as any, { order_id: currentLock.order_id });
      toast("Takeover request sent", "info");
      onRequestTakeover?.();
    } catch (err: any) {
      toast(err.message ?? "Takeover failed", "error");
    } finally {
      setIsRequesting(false);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 16px",
        background: expired ? "rgba(220,38,38,0.12)" : "rgba(245,158,11,0.12)",
        borderBottom: `1px solid ${expired ? "var(--c-status-error, #DC2626)" : "var(--c-status-busy, #F59E0B)"}`,
        color: expired ? "var(--c-status-error, #DC2626)" : "var(--c-status-busy, #F59E0B)",
        fontSize: "var(--fs-sm, 13px)",
        fontWeight: 600,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 16 }}>🔒</span>
        <span>
          {expired
            ? `Lock expired — ${lock.holder_name} was editing this order`
            : `${lock.holder_name} is editing this order`}
        </span>
        {!expired && (
          <span
            style={{
              fontVariantNumeric: "tabular-nums",
              fontWeight: 700,
              color: secondsLeft <= 10 ? "var(--c-status-error, #DC2626)" : "inherit",
            }}
          >
            ({Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")})
          </span>
        )}
      </div>
      <button
        onClick={handleTakeover}
        disabled={isRequesting}
        style={{
          padding: "4px 12px",
          borderRadius: 6,
          background: "transparent",
          border: `1px solid ${expired ? "var(--c-status-error, #DC2626)" : "var(--c-status-busy, #F59E0B)"}`,
          color: expired ? "var(--c-status-error, #DC2626)" : "var(--c-status-busy, #F59E0B)",
          fontSize: "var(--fs-xs, 11px)",
          fontWeight: 700,
          cursor: isRequesting ? "not-allowed" : "pointer",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          opacity: isRequesting ? 0.6 : 1,
        }}
      >
        {isRequesting ? "⏳" : expired ? "Take Over" : "Request Takeover"}
      </button>
    </div>
  );
}
