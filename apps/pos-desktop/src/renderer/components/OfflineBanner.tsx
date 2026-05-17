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
import { WifiOff, CloudOff, ChevronDown, ChevronUp, X } from "lucide-react";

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

function SyncPanel({ stats, onClose }: { stats: SyncStats; onClose: () => void }) {
  return (
    <div
      role="dialog" aria-modal="true" aria-label="Sync status panel"
      style={{
        position: "fixed", top: 28, left: 0, right: 0, zIndex: 1100,
        background: "var(--c-surface)", borderBottom: "1px solid var(--c-border)",
        boxShadow: "var(--c-shadow-md)", padding: "var(--space-3) var(--space-4)",
        display: "flex", gap: "var(--space-5)", alignItems: "flex-start",
        animation: "slide-down 150ms ease forwards",
      }}
    >
      <style>{`@keyframes slide-down { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-4)" }}>
        <StatCard label="Network" value={stats.isOnline ? "Online" : "Offline"} ok={stats.isOnline} />
        <StatCard label="Pending Sync" value={`${stats.outboxDepth} record${stats.outboxDepth !== 1 ? "s" : ""}`} ok={stats.outboxDepth === 0} />
        <StatCard
          label="Last Sync"
          value={stats.lastSyncAt ? new Date(stats.lastSyncAt).toLocaleTimeString() : "Never"}
          ok={!!stats.lastSyncAt}
        />
        {stats.lastError && (
          <div style={{
            gridColumn: "1 / -1", padding: "var(--space-2) var(--space-3)",
            background: "var(--c-danger-bg)", border: "1px solid rgba(239,68,68,0.2)",
            borderRadius: "var(--radius-md)", color: "var(--c-danger)", fontSize: "var(--fs-secondary)",
          }}>
            <strong>Last error:</strong> {stats.lastError}
          </div>
        )}
      </div>

      <button aria-label="Close" onClick={onClose} className="btn-icon"><X size={14} /></button>
    </div>
  );
}

function StatCard({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <span className="text-label">{label}</span>
      <span style={{ fontSize: "var(--fs-section)", fontWeight: 600, color: ok === false ? "var(--c-danger)" : ok ? "var(--c-success)" : "var(--c-text-primary)" }}>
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

  const isOffline = !isOnline;

  return (
    <>
      <button
        onClick={handleToggle}
        aria-expanded={panelOpen}
        aria-label="Sync status"
        style={{
          display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--space-2)",
          width: "100%", padding: "4px var(--space-4)", cursor: "pointer", border: "none",
          background: isOffline ? "var(--c-danger)" : "var(--c-warning)",
          color: isOffline ? "#fff" : "#000",
          fontSize: "var(--fs-secondary)", fontWeight: 600, flexShrink: 0,
          fontFamily: "inherit",
        }}
      >
        {isOffline ? <WifiOff size={12} /> : <CloudOff size={12} />}
        <span>
          {isOffline && outboxDepth > 0 && `Offline — ${outboxDepth} record${outboxDepth !== 1 ? "s" : ""} pending sync`}
          {isOffline && outboxDepth === 0 && "Offline mode — orders saved locally"}
          {!isOffline && outboxDepth > 0 && `Syncing — ${outboxDepth} record${outboxDepth !== 1 ? "s" : ""} pending`}
        </span>
        {panelOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
      {panelOpen && <SyncPanel stats={stats} onClose={handleClose} />}
    </>
  );
}
