import React, { useState } from 'react';
import { useUIStore, useSyncStore } from '../stores/index.ts';
import { CalendarDays, DollarSign, KeyRound, Sun, Moon } from 'lucide-react';
import LogoBrand from '../components/LogoBrand.tsx';

export default function BusinessDayScreen() {
  const { setOverlay, theme, toggleTheme } = useUIStore();
  const [openingCash, setOpeningCash] = useState('0');
  const [managerPin, setManagerPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const today = new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const handleStart = async () => {
    setIsProcessing(true);
    setError('');
    try {
      await window.pos.invoke('pos:business_day:open', {
        outlet_id: 'OUTLET001',
        register_id: 'REG-1',
        opening_cash: Number(openingCash),
        manager_pin: managerPin
      });
      setOverlay('main_order');
    } catch (err: any) {
      setError(err.message || 'Failed to open business day');
      setManagerPin('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && managerPin.length === 4) handleStart();
  };

  return (
    <div className="lock-screen">
      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        title="Toggle theme"
        style={{ position: 'fixed', top: 10, right: 12, zIndex: 100, width: 30, height: 30, borderRadius: 'var(--radius-sm)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
      </button>
      <div style={{ marginBottom: 24 }}>
        <LogoBrand height={90} />
      </div>
      <div className="lock-card" style={{ width: 400 }}>
        {/* Icon */}
        <div style={{ display: 'inline-flex', padding: '14px', borderRadius: '50%', background: 'var(--c-info-bg)', marginBottom: 'var(--space-4)', border: '1px solid var(--c-border)', color: 'var(--c-primary)' }}>
          <CalendarDays size={28} />
        </div>

        <h1 style={{ marginBottom: 'var(--space-1)' }}>Open Business Day</h1>
        <p className="text-secondary" style={{ marginBottom: 'var(--space-5)' }}>{today}</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {/* Opening float */}
          <div style={{ textAlign: 'left' }}>
            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 'var(--space-1)' }}>
              <DollarSign size={11} /> Opening Cash Float (PKR)
            </label>
            <input
              type="number"
              value={openingCash}
              onChange={e => setOpeningCash(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                background: 'var(--c-surface-2)',
                border: '1px solid var(--c-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--c-text-primary)',
                fontSize: 'var(--fs-section)',
                fontWeight: 600,
                outline: 'none',
              }}
            />
          </div>

          {/* Manager PIN */}
          <div style={{ textAlign: 'left' }}>
            <label className="text-label" style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 'var(--space-1)' }}>
              <KeyRound size={11} /> Manager PIN
            </label>
            <input
              type="password"
              value={managerPin}
              onChange={e => setManagerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={handleKeyDown}
              maxLength={4}
              autoFocus
              placeholder="••••"
              style={{
                width: '100%',
                padding: '8px 12px',
                background: 'var(--c-surface-2)',
                border: '1px solid var(--c-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--c-text-primary)',
                fontSize: 'var(--fs-section)',
                letterSpacing: '0.3em',
                outline: 'none',
              }}
            />
          </div>

          {error && (
            <div style={{ color: 'var(--c-danger)', background: 'var(--c-danger-bg)', padding: '8px 12px', borderRadius: 'var(--radius-md)', fontSize: 'var(--fs-standard)' }}>
              {error}
            </div>
          )}

          <button
            className="btn btn-primary"
            style={{ height: 40, width: '100%', marginTop: 'var(--space-2)', fontSize: 'var(--fs-section)' }}
            onClick={handleStart}
            disabled={isProcessing || managerPin.length < 4}
          >
            {isProcessing ? 'Starting...' : 'Start Business Day'}
          </button>

          <button
            className="btn btn-ghost"
            style={{ width: '100%' }}
            onClick={() => setOverlay('login')}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
