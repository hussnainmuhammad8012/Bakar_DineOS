import React, { useState } from 'react';
import { MessageSquare, X, Check } from 'lucide-react';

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
    <div className="modal-overlay">
      <div className="modal-content" style={{ width: 380 }}>
        <div className="modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <MessageSquare size={16} className="text-secondary" />
            Order Remarks
          </div>
          <button className="btn-icon" onClick={onClose}><X size={14} /></button>
        </div>

        <textarea
          autoFocus
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. No onions, extra spicy, allergens..."
          style={{
            width: '100%', padding: '8px 12px', marginBottom: 'var(--space-4)',
            background: 'var(--c-surface-2)', border: '1px solid var(--c-border)',
            borderRadius: 'var(--radius-md)', color: 'var(--c-text-primary)',
            fontSize: 'var(--fs-standard)', resize: 'vertical', fontFamily: 'inherit',
          }}
        />

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onApply(text)} style={{ flex: 1 }}>
            <Check size={14} /> Save Remarks
          </button>
        </div>
      </div>
    </div>
  );
}
