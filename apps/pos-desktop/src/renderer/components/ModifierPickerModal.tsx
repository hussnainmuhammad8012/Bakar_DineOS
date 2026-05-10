/**
 * ModifierPickerModal — POS-003
 *
 * - Single-select (radio)  when min_select === max_select === 1
 * - Multi-select (checkbox) when max_select > 1
 * - Required groups (min_select > 0) have red border until satisfied
 * - Confirm button disabled until all required groups are satisfied
 */
import React, { useState, useMemo } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface ModifierOption {
  id: string;
  name: string;
  price: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  min_select: number;
  max_select: number;
  modifiers: ModifierOption[];
}

export interface SelectedModifier {
  modifier_id: string;
  name: string;
  price: number;
  group_id: string;
}

interface ModifierPickerModalProps {
  modifierGroups: ModifierGroup[];
  onConfirm: (selections: SelectedModifier[]) => void;
  onClose: () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(n: number) {
  if (n === 0) return 'Free';
  return `+PKR\u00A0${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

type SelectionMap = Record<string, string[]>; // groupId → [modifierId, …]

function isGroupSatisfied(group: ModifierGroup, selected: string[]): boolean {
  return selected.length >= group.min_select;
}

function isGroupAtMax(group: ModifierGroup, selected: string[]): boolean {
  return selected.length >= group.max_select;
}

// ── ModifierPickerModal ───────────────────────────────────────────────────────
export default function ModifierPickerModal({ modifierGroups, onConfirm, onClose }: ModifierPickerModalProps) {
  const [selections, setSelections] = useState<SelectionMap>(() =>
    Object.fromEntries(modifierGroups.map((g) => [g.id, []]))
  );
  const [touched, setTouched] = useState<Set<string>>(new Set());

  const allSatisfied = useMemo(
    () => modifierGroups.every((g) => isGroupSatisfied(g, selections[g.id] ?? [])),
    [modifierGroups, selections]
  );

  function handleToggle(group: ModifierGroup, modId: string) {
    setTouched((prev) => new Set([...prev, group.id]));
    setSelections((prev) => {
      const current = prev[group.id] ?? [];
      const isRadio = group.min_select === 1 && group.max_select === 1;

      if (isRadio) {
        // Radio: always exactly one selected
        return { ...prev, [group.id]: [modId] };
      }

      // Checkbox
      if (current.includes(modId)) {
        return { ...prev, [group.id]: current.filter((id) => id !== modId) };
      }
      if (isGroupAtMax(group, current)) {
        // At max — don't add
        return prev;
      }
      return { ...prev, [group.id]: [...current, modId] };
    });
  }

  function handleConfirm() {
    // Mark all groups touched to show validation
    setTouched(new Set(modifierGroups.map((g) => g.id)));
    if (!allSatisfied) return;

    const result: SelectedModifier[] = [];
    for (const group of modifierGroups) {
      for (const modId of selections[group.id] ?? []) {
        const mod = group.modifiers.find((m) => m.id === modId);
        if (mod) {
          result.push({ modifier_id: mod.id, name: mod.name, price: mod.price, group_id: group.id });
        }
      }
    }
    onConfirm(result);
  }

  // Total add-on price
  const totalAddOn = useMemo(() => {
    let sum = 0;
    for (const group of modifierGroups) {
      for (const modId of selections[group.id] ?? []) {
        const mod = group.modifiers.find((m) => m.id === modId);
        if (mod) sum += mod.price;
      }
    }
    return sum;
  }, [modifierGroups, selections]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose add-ons"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-modal, 500)' as any,
        background: 'rgba(0,0,0,0.65)',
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
          maxWidth: 580,
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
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
            flexShrink: 0,
          }}
        >
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: 'var(--fs-lg, 20px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)', margin: 0 }}>
              Customise
            </h3>
            <p style={{ fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)', margin: '2px 0 0' }}>
              {modifierGroups.filter((g) => g.min_select > 0).length} required group(s)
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
            }}
          >
            ×
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {modifierGroups.map((group) => {
            const selected = selections[group.id] ?? [];
            const isTouched = touched.has(group.id);
            const satisfied = isGroupSatisfied(group, selected);
            const isRequired = group.min_select > 0;
            const showError = isTouched && !satisfied;
            const isRadio = group.min_select === 1 && group.max_select === 1;

            return (
              <ModifierGroupSection
                key={group.id}
                group={group}
                selected={selected}
                isRadio={isRadio}
                showError={showError}
                isRequired={isRequired}
                atMax={isGroupAtMax(group, selected)}
                onToggle={(modId) => handleToggle(group, modId)}
              />
            );
          })}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--c-border, #2E3347)',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <button
            onClick={onClose}
            style={{
              flex: '0 0 auto',
              minWidth: 80,
              minHeight: 'var(--touch-target, 60px)',
              background: 'var(--c-action-neutral, #2E3347)',
              color: 'var(--c-action-neutral-fg, #F0F2F8)',
              border: '1px solid var(--c-border, #2E3347)',
              borderRadius: 'var(--radius-md, 12px)',
              fontWeight: 600,
              fontSize: 'var(--fs-base, 15px)',
              cursor: 'pointer',
            }}
          >
            ← Back
          </button>
          <button
            onClick={handleConfirm}
            disabled={!allSatisfied}
            style={{
              flex: 1,
              minHeight: 'var(--touch-primary, 72px)',
              background: allSatisfied ? 'var(--c-action-primary, #1F7A4D)' : 'var(--c-surface-3, #2A2F45)',
              color: allSatisfied ? '#fff' : 'var(--c-text-disabled, #5A6175)',
              border: 'none',
              borderRadius: 'var(--radius-md, 12px)',
              fontWeight: 700,
              fontSize: 'var(--fs-md, 17px)',
              cursor: allSatisfied ? 'pointer' : 'not-allowed',
              transition: 'background var(--motion-fast, 100ms)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span>Confirm</span>
            {totalAddOn > 0 && (
              <span
                style={{
                  fontSize: 'var(--fs-sm, 13px)',
                  color: allSatisfied ? 'rgba(255,255,255,0.7)' : 'var(--c-text-disabled, #5A6175)',
                }}
              >
                (+PKR\u00A0{totalAddOn.toLocaleString('en-PK')})
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── ModifierGroupSection ──────────────────────────────────────────────────────
interface GroupSectionProps {
  group: ModifierGroup;
  selected: string[];
  isRadio: boolean;
  showError: boolean;
  isRequired: boolean;
  atMax: boolean;
  onToggle: (modId: string) => void;
}

function ModifierGroupSection({ group, selected, isRadio, showError, isRequired, atMax, onToggle }: GroupSectionProps) {
  return (
    <div
      style={{
        margin: '8px 16px',
        borderRadius: 'var(--radius-md, 12px)',
        border: showError
          ? '2px solid var(--c-status-error, #DC2626)'
          : '1px solid var(--c-border, #2E3347)',
        background: 'var(--c-surface-2, #22263A)',
        overflow: 'hidden',
        transition: 'border-color var(--motion-fast, 100ms)',
      }}
    >
      {/* Group header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 16px',
          background: 'var(--c-surface-3, #2A2F45)',
          borderBottom: '1px solid var(--c-border, #2E3347)',
        }}
      >
        <span style={{ flex: 1, fontWeight: 700, fontSize: 'var(--fs-base, 15px)', color: 'var(--c-text-primary, #F0F2F8)' }}>
          {group.name}
        </span>
        <span
          style={{
            fontSize: 'var(--fs-xs, 11px)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-pill, 999px)',
            fontWeight: 600,
            background: isRequired
              ? showError
                ? 'var(--c-status-error-bg, rgba(220,38,38,0.12))'
                : 'rgba(31,122,77,0.12)'
              : 'var(--c-surface, #1A1D27)',
            color: isRequired
              ? showError
                ? 'var(--c-status-error, #DC2626)'
                : 'var(--c-action-primary, #1F7A4D)'
              : 'var(--c-text-muted, #8891AA)',
          }}
        >
          {isRequired ? 'Required' : 'Optional'}
        </span>
        <span style={{ fontSize: 'var(--fs-xs, 11px)', color: 'var(--c-text-muted, #8891AA)' }}>
          {isRadio ? 'Pick 1' : `Up to ${group.max_select}`}
        </span>
      </div>

      {/* Options */}
      <div style={{ padding: '4px 0' }}>
        {group.modifiers.map((mod) => {
          const isChecked = selected.includes(mod.id);
          const isDisabled = !isChecked && atMax;

          return (
            <ModifierRow
              key={mod.id}
              mod={mod}
              isChecked={isChecked}
              isDisabled={isDisabled}
              isRadio={isRadio}
              groupName={group.name}
              onToggle={() => onToggle(mod.id)}
            />
          );
        })}
      </div>

      {/* Error hint */}
      {showError && (
        <div
          style={{
            padding: '6px 16px 10px',
            fontSize: 'var(--fs-xs, 11px)',
            color: 'var(--c-status-error, #DC2626)',
          }}
        >
          Please select at least {group.min_select} option{group.min_select > 1 ? 's' : ''}.
        </div>
      )}
    </div>
  );
}

// ── ModifierRow ───────────────────────────────────────────────────────────────
interface ModifierRowProps {
  mod: ModifierOption;
  isChecked: boolean;
  isDisabled: boolean;
  isRadio: boolean;
  groupName: string;
  onToggle: () => void;
}

function ModifierRow({ mod, isChecked, isDisabled, isRadio, groupName, onToggle }: ModifierRowProps) {
  return (
    <button
      role={isRadio ? 'radio' : 'checkbox'}
      aria-checked={isChecked}
      aria-label={`${mod.name} — ${fmt(mod.price)}`}
      disabled={isDisabled && !isChecked}
      onClick={onToggle}
      style={{
        display: 'flex',
        width: '100%',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        minHeight: 'var(--touch-target, 60px)',
        background: isChecked ? 'rgba(31,122,77,0.1)' : 'transparent',
        border: 'none',
        borderBottom: '1px solid var(--c-divider, rgba(255,255,255,0.06))',
        cursor: isDisabled && !isChecked ? 'not-allowed' : 'pointer',
        opacity: isDisabled && !isChecked ? 0.4 : 1,
        transition: 'background var(--motion-fast, 100ms)',
        textAlign: 'left',
      }}
      onMouseEnter={(e) => {
        if (!isDisabled || isChecked)
          (e.currentTarget as HTMLElement).style.background = isChecked ? 'rgba(31,122,77,0.18)' : 'var(--c-surface-3, #2A2F45)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = isChecked ? 'rgba(31,122,77,0.1)' : 'transparent';
      }}
    >
      {/* Custom radio / checkbox visual */}
      <span
        style={{
          width: 20,
          height: 20,
          borderRadius: isRadio ? '50%' : 4,
          border: isChecked
            ? '2px solid var(--c-action-primary, #1F7A4D)'
            : '2px solid var(--c-border-strong, #3D4360)',
          background: isChecked ? 'var(--c-action-primary, #1F7A4D)' : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          transition: 'all var(--motion-fast, 100ms)',
        }}
      >
        {isChecked && (
          <span style={{ color: '#fff', fontSize: isRadio ? 8 : 11, fontWeight: 900 }}>
            {isRadio ? '●' : '✓'}
          </span>
        )}
      </span>

      {/* Name */}
      <span
        style={{
          flex: 1,
          fontSize: 'var(--fs-base, 15px)',
          fontWeight: isChecked ? 600 : 400,
          color: isChecked ? 'var(--c-text-primary, #F0F2F8)' : 'var(--c-text-secondary, #C5CAD8)',
        }}
      >
        {mod.name}
      </span>

      {/* Price */}
      <span
        style={{
          fontSize: 'var(--fs-sm, 13px)',
          fontWeight: 600,
          color: mod.price === 0 ? 'var(--c-status-open, #22C55E)' : 'var(--c-action-money, #C49A2A)',
          fontVariantNumeric: 'tabular-nums',
          flexShrink: 0,
        }}
      >
        {fmt(mod.price)}
      </span>
    </button>
  );
}
