import React, { useState } from "react";
import ModifierPickerModal, { type SelectedModifier } from "./ModifierPickerModal.tsx";
import { X } from "lucide-react";

export interface Variant { id: string; name: string; label?: string; price_delta: number; price: number; is_available: boolean; }
export interface ModifierGroup { id: string; name: string; min_select: number; max_select: number; modifiers: Array<{ id: string; name: string; price: number; }>; }
export interface MenuItem { id: string; name: string; base_price: number; image_url?: string | null; variants: Variant[]; modifier_groups: ModifierGroup[]; }

interface VariantPickerModalProps {
  item: MenuItem;
  onSelect: (variant: Variant, modifiers: SelectedModifier[]) => void;
  onClose: () => void;
}

function fmt(n: number) { return `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 0 })}`; }

export default function VariantPickerModal({ item, onSelect, onClose }: VariantPickerModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const hasModifiers = item.modifier_groups.length > 0;

  function handleVariantTap(variant: Variant) {
    if (!variant.is_available) return;
    if (hasModifiers) setSelectedVariant(variant);
    else onSelect(variant, []);
  }

  function handleModifiersConfirm(modifiers: SelectedModifier[]) {
    if (selectedVariant) onSelect(selectedVariant, modifiers);
  }

  if (selectedVariant) return <ModifierPickerModal modifierGroups={item.modifier_groups} onConfirm={handleModifiersConfirm} onClose={() => setSelectedVariant(null)} />;

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ zIndex: 500 }}>
      <div style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", boxShadow: "var(--c-shadow-modal)", width: 520, maxWidth: "95vw", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-3) var(--space-4)", borderBottom: "1px solid var(--c-border)" }}>
          {item.image_url && <img src={item.image_url} alt="" style={{ width: 48, height: 48, borderRadius: "var(--radius-md)", objectFit: "cover", flexShrink: 0 }} />}
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)", margin: 0 }}>{item.name}</h3>
            <p style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-muted)", margin: "2px 0 0" }}>Choose your size</p>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {/* Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: "var(--space-3)", padding: "var(--space-4)" }}>
          {item.variants.map((v) => <VariantTile key={v.id} variant={v} isSelected={false} onTap={handleVariantTap} />)}
        </div>

        {hasModifiers && (
          <div style={{ padding: "0 var(--space-4) var(--space-4)", fontSize: "var(--fs-label)", color: "var(--c-text-muted)", textAlign: "center" }}>
            You can customise add-ons in the next step
          </div>
        )}
      </div>
    </div>
  );
}

function VariantTile({ variant, isSelected, onTap }: { variant: Variant; isSelected: boolean; onTap: (v: Variant) => void; }) {
  const unavailable = !variant.is_available;
  const showDelta = variant.price_delta !== 0;
  const deltaLabel = showDelta ? `${variant.price_delta > 0 ? "+" : ""}${fmt(variant.price_delta)}` : null;

  return (
    <button aria-pressed={isSelected} disabled={unavailable} onClick={() => onTap(variant)}
      style={{
        minHeight: 80, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--space-1)", padding: "var(--space-3) var(--space-2)",
        borderRadius: "var(--radius-md)", border: isSelected ? "2px solid var(--c-primary)" : "1px solid var(--c-border)", background: isSelected ? "var(--c-info-bg)" : unavailable ? "var(--c-surface-2)" : "var(--c-surface)",
        cursor: unavailable ? "not-allowed" : "pointer", opacity: unavailable ? 0.5 : 1, transition: "all var(--motion-fast)", position: "relative"
      }}
      onMouseEnter={(e) => { if (!unavailable) (e.currentTarget as HTMLElement).style.borderColor = "var(--c-primary)"; }}
      onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.borderColor = "var(--c-border)"; }}
    >
      {variant.label && <span style={{ fontSize: "28px", fontWeight: 900, color: unavailable ? "var(--c-text-muted)" : "var(--c-text-primary)", lineHeight: 1 }}>{variant.label}</span>}
      <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600, color: unavailable ? "var(--c-text-muted)" : "var(--c-text-secondary)" }}>{variant.name}</span>
      <span style={{ fontSize: "var(--fs-standard)", fontWeight: 700, color: unavailable ? "var(--c-text-muted)" : "var(--c-text-primary)", fontVariantNumeric: "tabular-nums" }}>{fmt(variant.price)}</span>
      {deltaLabel && <span style={{ fontSize: "var(--fs-label)", color: variant.price_delta > 0 ? "var(--c-warning)" : "var(--c-success)" }}>({deltaLabel})</span>}
      {unavailable && <span style={{ position: "absolute", top: 6, right: 6, background: "var(--c-danger)", color: "#fff", fontSize: "10px", fontWeight: 700, padding: "2px 6px", borderRadius: "var(--radius-sm)" }}>86</span>}
    </button>
  );
}
