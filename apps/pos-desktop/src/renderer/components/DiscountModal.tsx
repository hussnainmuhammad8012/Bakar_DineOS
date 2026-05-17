import React, { useState } from 'react';
import { Percent, X, Check } from 'lucide-react';

const QUICK_DISCOUNTS = [5, 10, 15, 20, 25, 50];

export default function DiscountModal({
  currentPct,
  onApply,
  onClose,
}: {
  currentPct: number;
  onApply: (pct: number) => void;
  onClose: () => void;
}) {
  const [pct, setPct] = useState(currentPct);

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ width: 320 }}>
        <div className="modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Percent size={16} className="text-secondary" />
            Apply Discount
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
          {QUICK_DISCOUNTS.map(d => (
            <button
              key={d}
              onClick={() => setPct(d)}
              className={`cat-pill ${pct === d ? 'active' : ''}`}
            >
              {d}%
            </button>
          ))}
        </div>

        <div style={{ marginBottom: 'var(--space-4)' }}>
          <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Custom %</label>
          <input
            type="number"
            min={0}
            max={100}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            style={{
              width: '100%', padding: '8px 12px', background: 'var(--c-surface-2)',
              border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)',
              color: 'var(--c-text-primary)', fontSize: 'var(--fs-section)', fontWeight: 600,
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onApply(pct)} style={{ flex: 1 }}>
            <Check size={14} /> Apply {pct}%
          </button>
        </div>
      </div>
    </div>
  );
}
