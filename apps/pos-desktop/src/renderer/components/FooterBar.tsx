/**
 * FooterBar — DESIGN_GUIDE §6.4
 * Date, time, shift label, cashier name, total bills count, online indicator
 */
import React, { useEffect, useState } from "react";
import { useSyncStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";

interface FooterBarProps {
  shiftLabel?: string;
  totalBills?: number;
}

function formatDateTime(date: Date): { date: string; time: string } {
  return {
    date: date.toLocaleDateString("en-PK", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: date.toLocaleTimeString("en-PK", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }),
  };
}

export default function FooterBar({ shiftLabel = "Morning Shift", totalBills = 0 }: FooterBarProps) {
  const { is_online } = useSyncStore();
  const { user } = useAuthStore();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { date, time } = formatDateTime(now);
  const cashierName = user
    ? (user.display_name ?? user.full_name?.split(" ")[0] ?? "Cashier")
    : "—";

  return (
    <footer className="footer-bar">
      <div className="footer-left">
        <div className="footer-item">
          <span>📅</span>
          <span>{date}</span>
        </div>
        <div className="footer-item">
          <span>🕐</span>
          <strong>{time}</strong>
        </div>
        <div className="footer-item">
          <span>🔄</span>
          <span>Shift: <strong>{shiftLabel}</strong></span>
        </div>
      </div>

      <div className="footer-right">
        <div className="footer-item">
          <span>👤</span>
          <span>Cashier: <strong>{cashierName}</strong></span>
        </div>
        <div className="footer-item">
          <span>🧾</span>
          <span>Total Bills: <strong>{totalBills}</strong></span>
        </div>
        <div className="footer-item">
          <span className={is_online ? "footer-online-dot" : "footer-offline-dot"} />
          <span>{is_online ? "Online" : "Offline"}</span>
        </div>
      </div>
    </footer>
  );
}
