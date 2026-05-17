import React, { useState, useMemo } from "react";
import { X, ArrowLeft, CheckCircle2 } from "lucide-react";

export interface ModifierOption { id: string; name: string; price: number; }
export interface ModifierGroup { id: string; name: string; min_select: number; max_select: number; modifiers: ModifierOption[]; }
export interface SelectedModifier { modifier_id: string; name: string; price: number; group_id: string; }

interface ModifierPickerModalProps {
  modifierGroups: ModifierGroup[];
  onConfirm: (selections: SelectedModifier[]) => void;
  onClose: () => void;
}

function fmt(n: number) { return n === 0 ? "Free" : `+PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 0 })}`; }

export default function ModifierPickerModal({ modifierGroups, onConfirm, onClose }: ModifierPickerModalProps) {
  const [selections, setSelections] = useState<Record<string, string[]>>(() => Object.fromEntries(modifierGroups.map((g) => [g.id, []])));
  const [touched, setTouched] = useState<Set<string>>(new Set());

  const allSatisfied = useMemo(() => modifierGroups.every((g) => (selections[g.id] ?? []).length >= g.min_select), [modifierGroups, selections]);
  const totalAddOn = useMemo(() => modifierGroups.reduce((sum, g) => sum + (selections[g.id] ?? []).reduce((s, modId) => s + (g.modifiers.find((m) => m.id === modId)?.price ?? 0), 0), 0), [modifierGroups, selections]);

  function handleToggle(group: ModifierGroup, modId: string) {
    setTouched((prev) => new Set([...prev, group.id]));
    setSelections((prev) => {
      const current = prev[group.id] ?? [];
      if (group.min_select === 1 && group.max_select === 1) return { ...prev, [group.id]: [modId] };
      if (current.includes(modId)) return { ...prev, [group.id]: current.filter((id) => id !== modId) };
      if (current.length >= group.max_select) return prev;
      return { ...prev, [group.id]: [...current, modId] };
    });
  }

  function handleConfirm() {
    setTouched(new Set(modifierGroups.map((g) => g.id)));
    if (!allSatisfied) return;
    const result: SelectedModifier[] = [];
    for (const group of modifierGroups) {
      for (const modId of selections[group.id] ?? []) {
        const mod = group.modifiers.find((m) => m.id === modId);
        if (mod) result.push({ modifier_id: mod.id, name: mod.name, price: mod.price, group_id: group.id });
      }
    }
    onConfirm(result);
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 500 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 580, maxWidth: "95vw", maxHeight: "85vh", display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-3) var(--space-4)", borderBottom: "1px solid var(--c-border)", flexShrink: 0 }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)", margin: 0 }}>Customise</h3>
            <p style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", margin: "2px 0 0" }}>{modifierGroups.filter((g) => g.min_select > 0).length} required group(s)</p>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "var(--space-2) 0" }}>
          {modifierGroups.map((group) => {
            const selected = selections[group.id] ?? [];
            const isTouched = touched.has(group.id);
            const satisfied = selected.length >= group.min_select;
            const showError = isTouched && !satisfied;
            const isRadio = group.min_select === 1 && group.max_select === 1;

            return (
              <div key={group.id} style={{ margin: "var(--space-2) var(--space-4)", borderRadius: "var(--radius-md)", border: `1px solid ${showError ? "var(--c-danger)" : "var(--c-border)"}`, background: "var(--c-surface-2)", overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", background: "var(--c-surface)", borderBottom: "1px solid var(--c-border)" }}>
                  <span style={{ flex: 1, fontWeight: 700, fontSize: "var(--fs-standard)", color: "var(--c-text-primary)" }}>{group.name}</span>
                  <span style={{ fontSize: "var(--fs-label)", padding: "2px 8px", borderRadius: "var(--radius-pill)", fontWeight: 600, background: group.min_select > 0 ? (showError ? "var(--c-danger-bg)" : "var(--c-info-bg)") : "var(--c-surface-2)", color: group.min_select > 0 ? (showError ? "var(--c-danger)" : "var(--c-primary)") : "var(--c-text-muted)" }}>
                    {group.min_select > 0 ? "Required" : "Optional"}
                  </span>
                  <span style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)" }}>{isRadio ? "Pick 1" : `Up to ${group.max_select}`}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {group.modifiers.map((mod) => {
                    const isChecked = selected.includes(mod.id);
                    const isDisabled = !isChecked && selected.length >= group.max_select;
                    return (
                      <button key={mod.id} onClick={() => handleToggle(group, mod.id)} disabled={isDisabled && !isChecked}
                        style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-3)", minHeight: 56, border: "none", borderBottom: "1px solid var(--c-border)", background: isChecked ? "var(--c-info-bg)" : "transparent", cursor: isDisabled && !isChecked ? "not-allowed" : "pointer", opacity: isDisabled && !isChecked ? 0.4 : 1, textAlign: "left", transition: "all var(--motion-fast)" }}
                      >
                        <div style={{ width: 18, height: 18, borderRadius: isRadio ? "50%" : 4, border: `2px solid ${isChecked ? "var(--c-primary)" : "var(--c-text-muted)"}`, background: isChecked ? "var(--c-primary)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          {isChecked && <span style={{ color: "#fff", fontSize: isRadio ? 8 : 11, fontWeight: 900 }}>{isRadio ? "●" : "✓"}</span>}
                        </div>
                        <span style={{ flex: 1, fontSize: "var(--fs-standard)", fontWeight: isChecked ? 600 : 400, color: isChecked ? "var(--c-text-primary)" : "var(--c-text-secondary)" }}>{mod.name}</span>
                        <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: mod.price === 0 ? "var(--c-success)" : "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>{fmt(mod.price)}</span>
                      </button>
                    );
                  })}
                </div>
                {showError && <div style={{ padding: "6px 16px 10px", fontSize: "var(--fs-label)", color: "var(--c-danger)" }}>Please select at least {group.min_select} option{group.min_select > 1 ? "s" : ""}.</div>}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div style={{ padding: "var(--space-3) var(--space-4)", borderTop: "1px solid var(--c-border)", display: "flex", gap: "var(--space-2)", flexShrink: 0 }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ minWidth: 100 }}><ArrowLeft size={14} /> Back</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={!allSatisfied} style={{ flex: 1, minHeight: 60, fontSize: "var(--fs-section)" }}>
            <CheckCircle2 size={16} /> Confirm {totalAddOn > 0 && <span style={{ opacity: 0.8, fontSize: "var(--fs-standard)" }}>(+PKR {totalAddOn.toLocaleString("en-PK")})</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
