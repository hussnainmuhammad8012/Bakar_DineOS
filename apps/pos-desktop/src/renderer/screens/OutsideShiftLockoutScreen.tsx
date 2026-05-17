import React, { useState } from 'react';
import { useAuthStore } from '../stores/authStore.ts';
import { useUIStore } from '../stores/index.ts';
import { Lock, ClipboardList } from 'lucide-react';

export default function OutsideShiftLockoutScreen() {
  const { user, can, logout } = useAuthStore();
  const { setOverlay } = useUIStore();
  const [isOpening, setIsOpening] = useState(false);

  const isManager = can('pos:business_day:open') || user?.role_keys.some((r) => ['manager', 'admin'].includes(r));
  const displayName = user ? (user.display_name ?? user.full_name.split(' ')[0]) : 'there';

  async function handleOpenDay() {
    setIsOpening(true);
    try {
      setOverlay('business_day_open');
    } finally {
      setIsOpening(false);
    }
  }

  function handleLogout() {
    logout();
    setOverlay('login');
  }

  return (
    <div className="lock-screen">
      <div className="lock-card">
        <div style={{ display: 'inline-flex', padding: '16px', borderRadius: '50%', background: 'var(--c-surface-2)', marginBottom: 'var(--space-4)', border: '1px solid var(--c-border)' }}>
          <Lock size={32} />
        </div>
        
        <h1 style={{ marginBottom: 'var(--space-2)' }}>No Shift Open</h1>
        <p className="text-secondary" style={{ marginBottom: 'var(--space-5)' }}>
          Hi {displayName}. The POS is currently locked outside of business hours.
          {isManager ? ' You have the required permissions to open the register.' : ' Please ask a manager to open the business day.'}
        </p>

        <div style={{ background: 'var(--c-surface-2)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', marginBottom: 'var(--space-5)', textAlign: 'left', border: '1px solid var(--c-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
            <span className="text-label">Status</span>
            <span style={{ fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--c-warning)', background: 'var(--c-warning-bg)', padding: '2px 8px', borderRadius: 'var(--radius-pill)' }}>Closed</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
            <span className="text-label">Date</span>
            <span className="text-standard" style={{ fontWeight: 500 }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="text-label">Time</span>
            <LiveClock />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          {isManager && (
            <button className="btn btn-primary" onClick={handleOpenDay} disabled={isOpening} style={{ height: 36, width: '100%', fontSize: 'var(--fs-standard)' }}>
              {isOpening ? 'Opening Register...' : 'Open Business Day'}
            </button>
          )}
          <button className="btn btn-secondary" onClick={handleLogout} style={{ height: 36, width: '100%' }}>
            Switch User
          </button>
        </div>
      </div>
      
      <div className="text-secondary" style={{ fontSize: 'var(--fs-label)' }}>
        Dine-OS POS • Desktop Client
      </div>
    </div>
  );
}

function LiveClock() {
  const [time, setTime] = React.useState(() => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));

  React.useEffect(() => {
    const tick = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  return <span className="text-standard" style={{ fontWeight: 500 }}>{time}</span>;
}
