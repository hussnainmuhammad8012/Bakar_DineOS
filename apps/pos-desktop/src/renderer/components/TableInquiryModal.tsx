/**
 * TableInquiryModal — DESIGN_GUIDE §7.1
 * Search by table number, floor sections, table cards with status color
 */
import React, { useState, useMemo } from "react";
import { useTablesStore } from "../stores/index.ts";

interface TableInquiryModalProps {
  onSelectTable?: (tableId: string) => void;
  onClose: () => void;
}

const STATUS_COLORS: Record<string, { bg: string; border: string; text: string; label: string }> = {
  available: { bg: "rgba(40,167,69,0.08)", border: "rgba(40,167,69,0.3)", text: "#28A745", label: "Available" },
  occupied: { bg: "rgba(255,193,7,0.08)", border: "rgba(255,193,7,0.3)", text: "#FFC107", label: "Occupied" },
  reserved: { bg: "rgba(26,115,232,0.08)", border: "rgba(26,115,232,0.3)", text: "#1A73E8", label: "Reserved" },
  closed: { bg: "rgba(108,117,125,0.08)", border: "rgba(108,117,125,0.3)", text: "#6C757D", label: "Closed" },
};

export default function TableInquiryModal({ onSelectTable, onClose }: TableInquiryModalProps) {
  const { tables, sections } = useTablesStore();
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState<string | "all">("all");

  const filteredTables = useMemo(() => {
    return tables.filter((t: any) => {
      const matchesSearch = !search || t.number?.toString().includes(search) || t.name?.toLowerCase().includes(search.toLowerCase());
      const matchesSection = activeSection === "all" || t.section_id === activeSection;
      return matchesSearch && matchesSection;
    });
  }, [tables, search, activeSection]);

  const groupedBySection = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const t of filteredTables) {
      const secId = t.section_id ?? "uncategorized";
      if (!map[secId]) map[secId] = [];
      map[secId].push(t);
    }
    return map;
  }, [filteredTables]);

  return (
    <div
      className="modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ zIndex: 600 }}
    >
      <div
        className="modal-card"
        style={{ width: 720, maxWidth: "90vw", maxHeight: "80vh", display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" }}
      >
        {/* Header */}
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: "var(--fs-lg)", color: "var(--c-text-primary)" }}>Table Inquiry</h3>
          <div style={{ flex: 1, position: "relative" }}>
            <input
              type="text"
              placeholder="Search table number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%", padding: "8px 12px 8px 32px",
                borderRadius: "var(--radius-pill)", background: "var(--c-surface-2)",
                border: "1px solid var(--c-border)", color: "var(--c-text-primary)",
                fontSize: "var(--fs-sm)", outline: "none",
              }}
            />
            <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", fontSize: 14 }}>🔍</span>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--c-text-muted)", fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>

        {/* Section tabs */}
        <div style={{ display: "flex", gap: 8, padding: "12px 24px", borderBottom: "1px solid var(--c-border)", overflowX: "auto" }}>
          <SectionPill
            label="All Sections"
            active={activeSection === "all"}
            onClick={() => setActiveSection("all")}
          />
          {(sections as any[]).map((s: any) => (
            <SectionPill
              key={s.id}
              label={s.name}
              active={activeSection === s.id}
              onClick={() => setActiveSection(s.id)}
            />
          ))}
        </div>

        {/* Table grid */}
        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          {Object.entries(groupedBySection).map(([secId, secTables]) => {
            const secName = (sections as any[]).find((s: any) => s.id === secId)?.name ?? "Uncategorized";
            return (
              <div key={secId} style={{ marginBottom: 16 }}>
                <h4 style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  {secName}
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
                  {secTables.map((t: any) => {
                    const statusKey = (t.status ?? "available") as string;
                    const st = STATUS_COLORS[statusKey] ?? STATUS_COLORS.available!;
                    return (
                      <button
                        key={t.id}
                        onClick={() => { onSelectTable?.(t.id); onClose(); }}
                        style={{
                          padding: 12, borderRadius: "var(--radius-md)",
                          background: st.bg, border: `1px solid ${st.border}`,
                          color: st.text, cursor: "pointer",
                          display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                          minHeight: 80, justifyContent: "center",
                        }}
                      >
                        <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>{t.number ?? t.name}</span>
                        <span style={{ fontSize: "var(--fs-xs)", fontWeight: 600 }}>{st.label}</span>
                        {t.seats && <span style={{ fontSize: 10, opacity: 0.7 }}>{t.seats} seats</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {filteredTables.length === 0 && (
            <div style={{ textAlign: "center", padding: 48, color: "var(--c-text-muted)" }}>No tables found</div>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "6px 14px", borderRadius: "var(--radius-pill)",
        background: active ? "var(--c-primary)" : "var(--c-surface-2)",
        border: `1px solid ${active ? "var(--c-primary)" : "var(--c-border)"}`,
        color: active ? "var(--c-primary-fg)" : "var(--c-text-secondary)",
        fontSize: "var(--fs-xs)", fontWeight: 600, cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
}
