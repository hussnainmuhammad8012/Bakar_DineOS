import React, { useEffect, useState } from "react";
import { useSyncStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";

interface FooterBarProps {
  shiftLabel?: string;
  totalBills?: number;
}

export default function FooterBar({ shiftLabel = "Active Shift", totalBills = 0 }: FooterBarProps) {
  const { is_online } = useSyncStore();
  const { user } = useAuthStore();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const date = now.toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  const cashierName = user ? (user.display_name ?? user.full_name?.split(" ")[0] ?? "Cashier") : "—";

  return (
    <footer className="footer-bar">
      <div className="footer-left">
        <div className="footer-item">
          <span>{date}</span>
        </div>
        <div style={{ width: 1, height: 10, background: 'var(--c-border)', margin: '0 var(--space-2)' }} />
        <div className="footer-item">
          <strong>{time}</strong>
        </div>
        <div style={{ width: 1, height: 10, background: 'var(--c-border)', margin: '0 var(--space-2)' }} />
        <div className="footer-item">
          <span>Shift:</span>
          <strong style={{ color: 'var(--c-primary)' }}>{shiftLabel}</strong>
        </div>
      </div>

      <div className="footer-right">
        <div className="footer-item">
          <span>Cashier:</span>
          <strong>{cashierName}</strong>
        </div>
        <div style={{ width: 1, height: 10, background: 'var(--c-border)', margin: '0 var(--space-2)' }} />
        <div className="footer-item">
          <span>Total Bills:</span>
          <strong>{totalBills}</strong>
        </div>
        <div style={{ width: 1, height: 10, background: 'var(--c-border)', margin: '0 var(--space-2)' }} />
        <div className="footer-item" style={{ gap: 4 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: is_online ? 'var(--c-success)' : 'var(--c-danger)', boxShadow: is_online ? '0 0 4px var(--c-success)' : 'none' }} />
          <strong style={{ color: is_online ? 'var(--c-success)' : 'var(--c-danger)' }}>{is_online ? "Online" : "Offline"}</strong>
        </div>
      </div>
    </footer>
  );
}
