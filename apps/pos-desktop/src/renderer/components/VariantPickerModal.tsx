/**
 * VariantPickerModal — POS-003
 *
 * Shows a grid of item variants (S/M/L/XL…) with prices.
 * 72px touch targets. After variant selection, if the item has
 * modifier groups, chains into <ModifierPickerModal>.
 */
import React, { useState } from 'react';
import ModifierPickerModal, { type SelectedModifier } from './ModifierPickerModal.tsx';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface Variant {
  id: string;
  name: string;        // e.g. "Small", "Large", "Family"
  label?: string;      // short label e.g. "S", "L"
  price_delta: number; // relative to base_price; 0 for same price
  price: number;       // absolute price (base_price + price_delta)
  is_available: boolean;
}

export interface ModifierGroup {
  id: string;
  name: string;
  min_select: number;
  max_select: number;
  modifiers: Array<{
    id: string;
    name: string;
    price: number;
  }>;
}

export interface MenuItem {
  id: string;
  name: string;
  base_price: number;
  image_url?: string | null;
  variants: Variant[];
  modifier_groups: ModifierGroup[];
}

interface VariantPickerModalProps {
  item: MenuItem;
  onSelect: (variant: Variant, modifiers: SelectedModifier[]) => void;
  onClose: () => void;
}

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

export default function VariantPickerModal({ item, onSelect, onClose }: VariantPickerModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);

  const hasModifiers = item.modifier_groups.length > 0;

  function handleVariantTap(variant: Variant) {
    if (!variant.is_available) return;
    if (hasModifiers) {
      // Chain into modifier picker
      setSelectedVariant(variant);
    } else {
      onSelect(variant, []);
    }
  }

  function handleModifiersConfirm(modifiers: SelectedModifier[]) {
    if (selectedVariant) {
      onSelect(selectedVariant, modifiers);
    }
  }

  // If we've picked a variant and need modifiers, hand off
  if (selectedVariant) {
    return (
      <ModifierPickerModal
        modifierGroups={item.modifier_groups}
        onConfirm={handleModifiersConfirm}
        onClose={() => setSelectedVariant(null)}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Choose variant for ${item.name}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-modal, 500)' as any,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          background: 'var(--c-surface, #1A1D27)',
          border: '1px solid var(--c-border, #2E3347)',
          borderRadius: 'var(--radius-xl, 20px)',
          boxShadow: 'var(--shadow-modal, 0 16px 64px rgba(0,0,0,0.7))',
          width: '100%',
          maxWidth: 520,
          overflow: 'hidden',
          animation: 'modal-pop 180ms var(--easing-emphasized, cubic-bezier(0.2,0,0,1)) forwards',
        }}
      >
        <style>{`
          @keyframes modal-pop {
            from { opacity: 0; transform: scale(0.95); }
            to   { opacity: 1; transform: scale(1); }
          }
        `}</style>

        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '16px 20px',
            borderBottom: '1px solid var(--c-border, #2E3347)',
          }}
        >
          {item.image_url && (
            <img
              src={item.image_url}
              alt=""
              style={{ width: 48, height: 48, borderRadius: 'var(--radius-sm, 8px)', objectFit: 'cover', flexShrink: 0 }}
            />
          )}
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: 'var(--fs-lg, 20px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)', margin: 0 }}>
              {item.name}
            </h3>
            <p style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)', margin: '2px 0 0' }}>
              Choose your size
            </p>
          </div>
          <button
            aria-label="Close"
            onClick={onClose}
            style={{
              background: 'var(--c-surface-2, #22263A)',
              border: 'none',
              borderRadius: 'var(--radius-pill, 999px)',
              width: 32,
              height: 32,
              cursor: 'pointer',
              color: 'var(--c-text-muted, #8891AA)',
              fontSize: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>

        {/* Variant grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
            gap: 12,
            padding: 20,
          }}
        >
          {item.variants.map((v) => (
            <VariantTile
              key={v.id}
              variant={v}
              basePrice={item.base_price}
              isSelected={false}
              onTap={handleVariantTap}
            />
          ))}
        </div>

        {/* Footer hint */}
        {hasModifiers && (
          <div
            style={{
              padding: '8px 20px 16px',
              fontSize: 'var(--fs-xs, 11px)',
              color: 'var(--c-text-muted, #8891AA)',
              textAlign: 'center',
            }}
          >
            You can customise add-ons in the next step
          </div>
        )}
      </div>
    </div>
  );
}

// ── VariantTile ───────────────────────────────────────────────────────────────
function VariantTile({
  variant,
  basePrice,
  isSelected,
  onTap,
}: {
  variant: Variant;
  basePrice: number;
  isSelected: boolean;
  onTap: (v: Variant) => void;
}) {
  const unavailable = !variant.is_available;
  const showDelta = variant.price_delta !== 0;
  const deltaLabel = showDelta
    ? `${variant.price_delta > 0 ? '+' : ''}${fmt(variant.price_delta)}`
    : null;

  return (
    <button
      aria-pressed={isSelected}
      aria-label={`${variant.name}, ${fmt(variant.price)}${unavailable ? ', unavailable' : ''}`}
      disabled={unavailable}
      onClick={() => onTap(variant)}
      style={{
        /* 72px primary touch target */
        minHeight: 'var(--touch-primary, 72px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        padding: '12px 8px',
        borderRadius: 'var(--radius-md, 12px)',
        border: isSelected
          ? '2px solid var(--c-action-primary, #1F7A4D)'
          : '2px solid var(--c-border, #2E3347)',
        background: isSelected
          ? 'rgba(31,122,77,0.15)'
          : unavailable
          ? 'var(--c-surface-2, #22263A)'
          : 'var(--c-surface-3, #2A2F45)',
        cursor: unavailable ? 'not-allowed' : 'pointer',
        opacity: unavailable ? 0.45 : 1,
        transition: 'all var(--motion-fast, 100ms)',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={(e) => {
        if (!unavailable)
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--c-action-primary, #1F7A4D)';
      }}
      onMouseLeave={(e) => {
        if (!isSelected)
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--c-border, #2E3347)';
      }}
    >
      {/* Short label badge (S, M, L, XL) */}
      {variant.label && (
        <span
          style={{
            fontSize: 'var(--fs-2xl, 30px)',
            fontWeight: 900,
            color: unavailable ? 'var(--c-text-disabled, #5A6175)' : 'var(--c-text-primary, #F0F2F8)',
            lineHeight: 1,
          }}
        >
          {variant.label}
        </span>
      )}
      <span
        style={{
          fontSize: 'var(--fs-sm, 13px)',
          fontWeight: 600,
          color: unavailable ? 'var(--c-text-disabled, #5A6175)' : 'var(--c-text-secondary, #C5CAD8)',
        }}
      >
        {variant.name}
      </span>
      <span
        style={{
          fontSize: 'var(--fs-base, 15px)',
          fontWeight: 700,
          color: unavailable ? 'var(--c-text-disabled, #5A6175)' : 'var(--c-action-money, #C49A2A)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {fmt(variant.price)}
      </span>
      {deltaLabel && (
        <span
          style={{
            fontSize: 'var(--fs-xs, 11px)',
            color: variant.price_delta > 0 ? 'var(--c-status-busy, #F59E0B)' : 'var(--c-status-open, #22C55E)',
          }}
        >
          ({deltaLabel})
        </span>
      )}

      {/* "86" badge for unavailable */}
      {unavailable && (
        <span
          style={{
            position: 'absolute',
            top: 6,
            right: 6,
            background: 'var(--c-status-error, #DC2626)',
            color: '#fff',
            fontSize: 'var(--fs-xs, 11px)',
            fontWeight: 700,
            padding: '1px 5px',
            borderRadius: 4,
          }}
        >
          86
        </span>
      )}
    </button>
  );
}
