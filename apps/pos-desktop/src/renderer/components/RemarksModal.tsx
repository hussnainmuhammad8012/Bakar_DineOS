import React, { useState } from 'react';

export default function RemarksModal({
  current,
  onApply,
  onClose,
}: {
  current: string;
  onApply: (remarks: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(current);

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <h3 style={{ marginTop: 0 }}>Order Remarks</h3>
        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ width: '100%', padding: 8, marginBottom: 12, borderRadius: 6, border: '1px solid var(--c-border)', background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', resize: 'none' }}
        />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={btnSecondary}>Cancel</button>
          <button onClick={() => onApply(text)} style={btnPrimary}>Save</button>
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
  borderRadius: 12, padding: 24, width: 360, border: '1px solid var(--c-border)',
};

const btnPrimary: React.CSSProperties = {
  background: 'var(--c-action-primary)', color: '#fff', border: 'none',
  borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontWeight: 700,
};

const btnSecondary: React.CSSProperties = {
  background: 'var(--c-surface-2)', color: 'var(--c-text-secondary)', border: '1px solid var(--c-border)',
  borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontWeight: 600,
};
