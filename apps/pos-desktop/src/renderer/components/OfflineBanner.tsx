/**
 * OfflineBanner — POS-006
 *
 * Sticky amber banner when:
 *   - navigator.onLine is false (real network loss), OR
 *   - outboxDepth > 0 (unsynced local writes)
 *
 * Tapping the banner opens a sync-stats panel.
 * Reads online state from:
 *   1. navigator.onLine + window online/offline events
 *   2. IPC `pos:sync:status` channel when available
 * Reads outboxDepth from window.pos IPC (stub-safe).
 */
import React, { useState, useEffect, useCallback } from "react";
import { useSyncStore } from "../stores/index.ts";

interface SyncStats {
  outboxDepth: number;
  lastSyncAt: number | string | null;
  lastError: string | null;
  isOnline: boolean;
}

// ── Hook: track online state & outbox depth ──────────────────────────────────
function useConnectivity() {
  const syncState = useSyncStore();
  const [browserOnline, setBrowserOnline] = useState(() => navigator.onLine);
  const [outboxDepth, setOutboxDepth] = useState(syncState.outbox_depth);
  const [stats, setStats] = useState<SyncStats>({
    outboxDepth: syncState.outbox_depth,
    lastSyncAt: syncState.last_sync_at as number | null,
    lastError: syncState.last_error,
    isOnline: syncState.is_online,
  });

  // Browser online/offline events
  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Poll outbox depth via IPC (stub-safe: falls back to 0 if IPC not available)
  useEffect(() => {
    async function fetchDepth() {
      try {
        const depth: number = await ((
          window as any
        ).electron?.getOutboxDepth?.() ??
          (window as any).pos?.invoke?.("pos:sync:get_outbox_depth", {}) ??
          Promise.resolve(0));
        setOutboxDepth(depth);
      } catch {
        setOutboxDepth(0);
      }
    }

    fetchDepth();
    const interval = setInterval(fetchDepth, 15_000);
    return () => clearInterval(interval);
  }, []);

  // Mirror Zustand syncStore changes into local stats
  useEffect(() => {
    const unsubscribe = useSyncStore.subscribe((s) => {
      setStats({
        outboxDepth: s.outbox_depth,
        lastSyncAt: s.last_sync_at as number | null,
        lastError: s.last_error,
        isOnline: s.is_online,
      });
      setOutboxDepth(s.outbox_depth);
    });
    return unsubscribe;
  }, []);

  const isOnline = browserOnline && syncState.is_online;

  return { isOnline, outboxDepth, stats };
}

// ── SyncPanel — tray that slides down on tap ─────────────────────────────────
function SyncPanel({
  stats,
  onClose,
}: {
  stats: SyncStats;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sync status panel"
      style={{
        position: "fixed",
        top: 32,
        left: 0,
        right: 0,
        zIndex: "var(--z-banner, 1100)" as any,
        background: "var(--c-surface, #1A1D27)",
        borderBottom: "1px solid var(--c-border, #2E3347)",
        boxShadow: "var(--shadow-lg, 0 8px 32px rgba(0,0,0,0.55))",
        padding: "16px 24px",
        display: "flex",
        gap: 32,
        alignItems: "flex-start",
        animation: "slide-down 200ms ease forwards",
      }}
    >
      <style>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 16,
        }}
      >
        <StatCard
          label="Network"
          value={stats.isOnline ? "🟢 Online" : "🔴 Offline"}
        />
        <StatCard
          label="Pending Sync"
          value={`${stats.outboxDepth} record${stats.outboxDepth !== 1 ? "s" : ""}`}
        />
        <StatCard
          label="Last Sync"
          value={
            stats.lastSyncAt
              ? new Date(
                  typeof stats.lastSyncAt === "number"
                    ? stats.lastSyncAt
                    : stats.lastSyncAt,
                ).toLocaleTimeString()
              : "Never"
          }
        />
        {stats.lastError && (
          <div
            style={{
              gridColumn: "1 / -1",
              padding: "8px 12px",
              background: "var(--c-status-error-bg, rgba(220,38,38,0.12))",
              border: "1px solid var(--c-status-error, #DC2626)",
              borderRadius: "var(--radius-sm, 8px)",
              color: "var(--c-status-error, #DC2626)",
              fontSize: "var(--fs-sm, 13px)",
            }}
          >
            <strong>Last error:</strong> {stats.lastError}
          </div>
        )}
      </div>

      <button
        aria-label="Close sync panel"
        onClick={onClose}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "var(--c-text-muted, #8891AA)",
          fontSize: 18,
          lineHeight: 1,
          padding: 4,
          flexShrink: 0,
        }}
      >
        ×
      </button>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span
        style={{
          fontSize: "var(--fs-xs, 11px)",
          color: "var(--c-text-muted, #8891AA)",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: "var(--fs-md, 17px)",
          fontWeight: 600,
          color: "var(--c-text-primary, #F0F2F8)",
        }}
      >
        {value}
      </span>
    </div>
  );
}

// ── OfflineBanner ─────────────────────────────────────────────────────────────
export default function OfflineBanner() {
  const { isOnline, outboxDepth, stats } = useConnectivity();
  const [panelOpen, setPanelOpen] = useState(false);

  const shouldShow = !isOnline || outboxDepth > 0;

  const handleToggle = useCallback(() => setPanelOpen((v) => !v), []);
  const handleClose = useCallback(() => setPanelOpen(false), []);

  // Close panel when banner disappears
  useEffect(() => {
    if (!shouldShow) setPanelOpen(false);
  }, [shouldShow]);

  if (!shouldShow) return null;

  let message = "";
  if (!isOnline && outboxDepth > 0) {
    message = `⚠  Offline — ${outboxDepth} record${outboxDepth !== 1 ? "s" : ""} pending sync`;
  } else if (!isOnline) {
    message = "⚠  Offline mode — orders saved locally";
  } else {
    message = `↑  Syncing — ${outboxDepth} record${outboxDepth !== 1 ? "s" : ""} pending`;
  }

  return (
    <>
      <button
        className="offline-banner"
        onClick={handleToggle}
        aria-expanded={panelOpen}
        aria-label="Sync status — tap to view details"
        style={{
          // override .offline-banner display to be clickable
          cursor: "pointer",
          border: "none",
          width: "100%",
          fontFamily: "inherit",
        }}
      >
        <span>{message}</span>
        <span style={{ marginLeft: 8, fontSize: 10, opacity: 0.7 }}>
          {panelOpen ? "▲" : "▼"}
        </span>
      </button>

      {panelOpen && <SyncPanel stats={stats} onClose={handleClose} />}
    </>
  );
}
