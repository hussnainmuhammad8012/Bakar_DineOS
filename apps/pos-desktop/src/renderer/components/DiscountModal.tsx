import React, { useState } from 'react';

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
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <h3 style={{ marginTop: 0 }}>Apply Discount</h3>
        <label style={{ display: 'block', marginBottom: 12 }}>
          Discount %
          <input
            type="number"
            min={0}
            max={100}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--c-border)', background: 'var(--c-surface-2)', color: 'var(--c-text-primary)' }}
          />
        </label>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={btnSecondary}>Cancel</button>
          <button onClick={() => onApply(pct)} style={btnPrimary}>Apply</button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--c-surface)', color: 'var(--c-text-primary)',
  borderRadius: 12, padding: 24, width: 320, border: '1px solid var(--c-border)',
};

const btnPrimary: React.CSSProperties = {
  background: 'var(--c-action-primary)', color: '#fff', border: 'none',
  borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontWeight: 700,
};

const btnSecondary: React.CSSProperties = {
  background: 'var(--c-surface-2)', color: 'var(--c-text-secondary)', border: '1px solid var(--c-border)',
  borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontWeight: 600,
};
