import React from 'react';

// Common Button
export const Button = ({ children, variant = 'primary', className = '', ...props }: any) => {
  return (
    <button className={`btn btn-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
};

// PIN Keypad
export const Keypad = ({ onKey, disabled }: { onKey: (k: string) => void, disabled?: boolean }) => {
  const keys = ['1','2','3','4','5','6','7','8','9','clear','0','backspace'];
  return (
    <div className="pin-keypad">
      {keys.map(k => (
        <button
          key={k}
          className={`pin-key ${k === 'backspace' || k === 'clear' ? 'pin-key-action' : ''}`}
          onClick={() => onKey(k)}
          disabled={disabled}
        >
          {k === 'backspace' ? '⌫' : k === 'clear' ? 'C' : k}
        </button>
      ))}
    </div>
  );
};

// Offline Banner
export const OfflineBanner = ({ isOnline, outboxDepth }: { isOnline: boolean, outboxDepth: number }) => {
  if (isOnline && outboxDepth === 0) return null;
  return (
    <div className="offline-banner">
      <span>⚠️</span>
      <span>
        {!isOnline ? 'Offline mode' : ''}{outboxDepth > 0 ? ` — ${outboxDepth} records pending sync` : ''}
      </span>
    </div>
  );
};

// Modal Wrapper
export const Modal = ({ title, children, onClose }: { title: string, children: React.ReactNode, onClose?: () => void }) => {
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h3>{title}</h3>
        {children}
        {onClose && (
          <div className="modal-actions mt-4">
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </div>
        )}
      </div>
    </div>
  );
};

// Timer Badge for SLA
export const TimerBadge = ({ startTime, targetMin }: { startTime: number, targetMin: number }) => {
  const [elapsed, setElapsed] = React.useState(0);
  React.useEffect(() => {
    const handle = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 60000)), 10000);
    return () => clearInterval(handle);
  }, [startTime]);

  const pct = (elapsed / targetMin) * 100;
  const color = pct >= 100 ? 'red' : pct >= 80 ? 'amber' : 'green';
  
  return <span className={`sla-timer sla-${color}`}>{elapsed}:{String(0).padStart(2,'0')} / {targetMin}:00</span>;
};

// Price Display (Pakistani formatting)
export const PriceDisplay = ({ amount }: { amount: number }) => {
  const formatted = amount.toLocaleString('en-PK', { minimumFractionDigits: 2 });
  return <span>PKR {formatted}</span>;
};

// PIN Prompt Modal (Manager Override)
export const PinPromptModal = ({ reason, onPinEntered, onCancel }: { reason: string, onPinEntered: (pin: string) => void, onCancel: () => void }) => {
  const [pin, setPin] = React.useState('');
  return (
    <Modal title="Manager PIN Required" onClose={onCancel}>
      <p style={{ marginBottom: '16px', color: 'var(--color-text-muted)' }}>{reason}</p>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', justifyContent: 'center' }}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <div key={i} className={`pin-dot ${i < pin.length ? 'filled' : ''}`} />
        ))}
      </div>
      <Keypad onKey={(k) => {
        if (k === 'clear') setPin('');
        else if (k === 'backspace') setPin(p => p.slice(0, -1));
        else if (pin.length < 6) {
          const newPin = pin + k;
          setPin(newPin);
          if (newPin.length >= 4) onPinEntered(newPin);
        }
      }} />
    </Modal>
  );
}
