import React, { useState, useMemo } from "react";
import { Search, X, LayoutGrid } from "lucide-react";
import { useTablesStore } from "../stores/index.ts";

interface TableInquiryModalProps {
  onSelectTable?: (tableId: string) => void;
  onClose: () => void;
}

const STATUS_CONFIG: Record<string, { bg: string; border: string; color: string; label: string; dot: string }> = {
  free:           { bg: "var(--c-success-bg)",  border: "rgba(16,185,129,0.3)", color: "var(--c-success)",    label: "Available", dot: "var(--c-success)" },
  occupied:       { bg: "var(--c-warning-bg)",  border: "rgba(245,158,11,0.3)", color: "var(--c-warning)",    label: "Occupied",  dot: "var(--c-warning)" },
  reserved:       { bg: "var(--c-info-bg)",     border: "rgba(59,130,246,0.3)", color: "var(--c-info)",       label: "Reserved",  dot: "var(--c-info)" },
  bill_printed:   { bg: "var(--c-danger-bg)",   border: "rgba(239,68,68,0.3)",  color: "var(--c-danger)",     label: "Bill Out",  dot: "var(--c-danger)" },
  out_of_service: { bg: "var(--c-surface-3)",   border: "var(--c-border)",      color: "var(--c-text-muted)", label: "Closed",    dot: "var(--c-text-muted)" },
};

const LEGEND = [
  { key: "free",           label: "Available" },
  { key: "occupied",       label: "Occupied" },
  { key: "reserved",       label: "Reserved" },
  { key: "out_of_service", label: "Closed" },
] as const;

export default function TableInquiryModal({ onSelectTable, onClose }: TableInquiryModalProps) {
  const { tables, sections } = useTablesStore();
  const [search, setSearch] = useState("");

  const filteredTables = useMemo(() => (tables as any[]).filter((t: any) =>
    !search || (t.name ?? "").toLowerCase().includes(search.toLowerCase())
  ), [tables, search]);

  const groupedBySection = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const t of filteredTables) {
      const key = t.section_id ?? "other";
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    return map;
  }, [filteredTables]);

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 600, alignItems: 'flex-start', justifyContent: 'flex-end', padding: '8px' }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 560, maxWidth: "50vw", maxHeight: "calc(100vh - 60px)", marginTop: 44, display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "10px 14px", borderBottom: "1px solid var(--c-border)", flexShrink: 0, background: "var(--c-surface-2)" }}>
          <LayoutGrid size={14} style={{ color: 'var(--c-primary)' }} />
          <span style={{ fontWeight: 600, fontSize: "var(--fs-standard)", color: "var(--c-text-primary)", flex: 1 }}>Table Inquiry</span>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        {/* Search + legend row */}
        <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--c-border)", flexShrink: 0, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, position: "relative" }}>
            <Search size={12} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--c-text-muted)" }} />
            <input autoFocus type="text" placeholder="Search table number..." value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ width: "100%", padding: "5px 10px 5px 26px", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-md)", color: "var(--c-text-primary)", fontSize: "var(--fs-standard)" }}
            />
          </div>
          {/* Legend */}
          <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
            {LEGEND.map(l => {
              const st = STATUS_CONFIG[l.key];
              return (
                <span key={l.key} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "var(--c-text-secondary)", whiteSpace: "nowrap" }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: st?.dot, display: "inline-block" }} />
                  {l.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Sections + table grid */}
        <div style={{ flex: 1, overflowY: "auto", padding: "10px 14px" }}>
          {filteredTables.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 120, color: "var(--c-text-muted)", gap: 8 }}>
              <Search size={28} opacity={0.2} /><span style={{ fontSize: "var(--fs-standard)" }}>No tables found</span>
            </div>
          ) : Object.entries(groupedBySection).map(([secId, secTables]) => {
            const secName = (sections as any[]).find((s: any) => s.id === secId)?.name ?? "Other";
            return (
              <div key={secId} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--c-text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>{secName}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
                  {(secTables as any[]).map((t: any) => {
                    const st = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.free!;
                    return (
                      <button key={t.id} onClick={() => { onSelectTable?.(t.id); onClose(); }}
                        style={{ padding: "8px 6px", borderRadius: "var(--radius-md)", background: st.bg, border: `1px solid ${st.border}`, color: st.color, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, transition: "all var(--motion-fast)", minHeight: 56 }}
                        onMouseEnter={(e) => (e.currentTarget.style.filter = "brightness(1.1)")}
                        onMouseLeave={(e) => (e.currentTarget.style.filter = "")}
                      >
                        <span style={{ fontSize: 12, fontWeight: 800, lineHeight: 1 }}>{t.name}</span>
                        {t.capacity && <span style={{ fontSize: 10, opacity: 0.8, fontWeight: 500 }}>{t.capacity} Seats</span>}
                        <span style={{ fontSize: 9, fontWeight: 600, marginTop: 1 }}>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div style={{ padding: "8px 14px", borderTop: "1px solid var(--c-border)", display: "flex", justifyContent: "flex-end", flexShrink: 0, background: "var(--c-surface-2)" }}>
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
