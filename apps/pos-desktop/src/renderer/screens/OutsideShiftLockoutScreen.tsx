/**
 * OutsideShiftLockoutScreen — POS-002
 *
 * Shown when the user is logged in but no shift is open.
 * Options:
 *   - Manager can open a new business day
 *   - Any user can logout
 *   - Counts down expected shift start time (stub)
 */
import React, { useState } from 'react';
import { useAuthStore } from '../stores/authStore.ts';
import { useUIStore } from '../stores/index.ts';
import OfflineBanner from '../components/OfflineBanner.tsx';
import { useToast } from '../hooks/useToast.ts';

export default function OutsideShiftLockoutScreen() {
  const { user, can, logout } = useAuthStore();
  const { setOverlay } = useUIStore();
  const { toast } = useToast();
  const [isOpening, setIsOpening] = useState(false);

  const isManager = can('pos:business_day:open') || user?.role_keys.some((r) => ['manager', 'admin'].includes(r));
  const displayName = user ? (user.display_name ?? user.full_name.split(' ')[0]) : 'there';

  async function handleOpenDay() {
    setIsOpening(true);
    try {
      setOverlay('business_day_open');
    } catch (err: any) {
      toast(err.message ?? 'Failed to open business day', 'error');
    } finally {
      setIsOpening(false);
    }
  }

  function handleLogout() {
    logout();
    setOverlay('login');
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        background: 'var(--c-bg, #0F1117)',
      }}
    >
      <OfflineBanner />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
          gap: 24,
          textAlign: 'center',
        }}
      >
        {/* Lock icon */}
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: '50%',
            background: 'var(--c-surface-2, #22263A)',
            border: '2px solid var(--c-border, #2E3347)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 48,
          }}
        >
          🔒
        </div>

        <div>
          <h1 style={{ fontSize: 'var(--fs-2xl, 30px)', fontWeight: 900, color: 'var(--c-text-primary, #F0F2F8)', margin: '0 0 8px' }}>
            No Shift Open
          </h1>
          <p style={{ fontSize: 'var(--fs-base, 15px)', color: 'var(--c-text-muted, #8891AA)', margin: 0, maxWidth: 400 }}>
            Hi {displayName} — the POS is locked outside business hours.
            {isManager
              ? ' You can open today\'s business day when ready.'
              : ' Please ask a manager to open the business day.'}
          </p>
        </div>

        {/* Status card */}
        <div
          style={{
            background: 'var(--c-surface, #1A1D27)',
            border: '1px solid var(--c-border, #2E3347)',
            borderRadius: 'var(--radius-lg, 16px)',
            padding: '20px 32px',
            width: '100%',
            maxWidth: 360,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ color: 'var(--c-text-muted, #8891AA)', fontSize: 'var(--fs-sm, 13px)' }}>Status</span>
            <span
              style={{
                fontSize: 'var(--fs-sm, 13px)',
                fontWeight: 600,
                color: 'var(--c-status-busy, #F59E0B)',
                background: 'var(--c-status-busy-bg, rgba(245,158,11,0.14))',
                padding: '2px 10px',
                borderRadius: 'var(--radius-pill, 999px)',
              }}
            >
              Closed
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ color: 'var(--c-text-muted, #8891AA)', fontSize: 'var(--fs-sm, 13px)' }}>Date</span>
            <span style={{ color: 'var(--c-text-primary, #F0F2F8)', fontSize: 'var(--fs-sm, 13px)', fontWeight: 600 }}>
              {new Date().toLocaleDateString('en-PK', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--c-text-muted, #8891AA)', fontSize: 'var(--fs-sm, 13px)' }}>Current Time</span>
            <LiveClock />
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 360 }}>
          {isManager && (
            <button
              onClick={handleOpenDay}
              disabled={isOpening}
              style={{
                minHeight: 'var(--touch-primary, 72px)',
                background: 'var(--c-action-primary, #1F7A4D)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius-md, 12px)',
                fontSize: 'var(--fs-md, 17px)',
                fontWeight: 700,
                cursor: isOpening ? 'not-allowed' : 'pointer',
                opacity: isOpening ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'background var(--motion-fast, 100ms)',
              }}
              onMouseEnter={(e) => { if (!isOpening) (e.currentTarget as HTMLElement).style.background = 'var(--c-action-primary-hover, #2A8F5D)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--c-action-primary, #1F7A4D)'; }}
            >
              <span>📋</span>
              <span>{isOpening ? 'Opening…' : 'Open Business Day'}</span>
            </button>
          )}

          <button
            onClick={handleLogout}
            style={{
              minHeight: 'var(--touch-target, 60px)',
              background: 'var(--c-action-neutral, #2E3347)',
              color: 'var(--c-action-neutral-fg, #F0F2F8)',
              border: '1px solid var(--c-border, #2E3347)',
              borderRadius: 'var(--radius-md, 12px)',
              fontSize: 'var(--fs-base, 15px)',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background var(--motion-fast, 100ms)',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--c-action-neutral-hover, #3A4059)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--c-action-neutral, #2E3347)'; }}
          >
            ← Switch User
          </button>
        </div>

        {/* Branding footer */}
        <div style={{ marginTop: 16, color: 'var(--c-text-disabled, #5A6175)', fontSize: 'var(--fs-xs, 11px)' }}>
          Dine-OS POS · v{(window as any).__APP_VERSION__ ?? '0.1.0'}
        </div>
      </div>
    </div>
  );
}

// ── LiveClock ─────────────────────────────────────────────────────────────────
function LiveClock() {
  const [time, setTime] = React.useState(() =>
    new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  React.useEffect(() => {
    const tick = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  return (
    <span style={{ color: 'var(--c-text-primary, #F0F2F8)', fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
      {time}
    </span>
  );
}
