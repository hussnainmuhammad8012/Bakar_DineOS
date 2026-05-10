/**
 * ToastStack — POS-007
 *
 * Renders toasts in a fixed top-right stack.
 * Variants: success, warning, error, info.
 * Errors require manual dismiss. All others auto-dismiss after 3 s.
 */
import React, { useEffect, useRef } from 'react';
import { useToastStore, type Toast } from '../hooks/useToast.ts';

// ── Variant styles ──────────────────────────────────────────────────────────
const VARIANT_STYLES: Record<Toast['variant'], React.CSSProperties & { icon: string }> = {
  success: {
    background: 'var(--c-status-open-bg, rgba(34,197,94,0.15))',
    borderLeft: '4px solid var(--c-status-open, #22C55E)',
    color: 'var(--c-text-primary, #F0F2F8)',
    icon: '✓',
  },
  warning: {
    background: 'var(--c-status-busy-bg, rgba(245,158,11,0.15))',
    borderLeft: '4px solid var(--c-status-busy, #F59E0B)',
    color: 'var(--c-text-primary, #F0F2F8)',
    icon: '⚠',
  },
  error: {
    background: 'var(--c-status-error-bg, rgba(220,38,38,0.15))',
    borderLeft: '4px solid var(--c-status-error, #DC2626)',
    color: 'var(--c-text-primary, #F0F2F8)',
    icon: '✕',
  },
  info: {
    background: 'var(--c-status-print-bg, rgba(14,165,233,0.15))',
    borderLeft: '4px solid var(--c-status-print, #0EA5E9)',
    color: 'var(--c-text-primary, #F0F2F8)',
    icon: 'ℹ',
  },
};

const ICON_COLORS: Record<Toast['variant'], string> = {
  success: 'var(--c-status-open, #22C55E)',
  warning: 'var(--c-status-busy, #F59E0B)',
  error: 'var(--c-status-error, #DC2626)',
  info: 'var(--c-status-print, #0EA5E9)',
};

// ── ToastItem ───────────────────────────────────────────────────────────────
function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const { icon, ...styles } = VARIANT_STYLES[toast.variant];
  const iconColor = ICON_COLORS[toast.variant];
  const timerBarRef = useRef<HTMLDivElement>(null);

  // Animate the progress bar for non-error toasts
  useEffect(() => {
    if (toast.variant === 'error') return;
    const bar = timerBarRef.current;
    if (!bar) return;
    // Start animation next frame so browser paints the bar at 100% first
    const raf = requestAnimationFrame(() => {
      bar.style.transition = 'width 3000ms linear';
      bar.style.width = '0%';
    });
    return () => cancelAnimationFrame(raf);
  }, [toast.variant]);

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '12px 14px',
        borderRadius: 'var(--radius-md, 12px)',
        boxShadow: 'var(--shadow-lg, 0 8px 32px rgba(0,0,0,0.55))',
        backdropFilter: 'blur(8px)',
        minWidth: 280,
        maxWidth: 380,
        pointerEvents: 'all',
        animation: 'toast-slide-in var(--motion-slow, 300ms) var(--easing-emphasized, cubic-bezier(0.2,0,0,1)) forwards',
        ...styles,
      }}
    >
      {/* Icon */}
      <span
        style={{
          fontSize: 16,
          fontWeight: 700,
          color: iconColor,
          lineHeight: 1,
          flexShrink: 0,
          paddingTop: 1,
        }}
      >
        {icon}
      </span>

      {/* Message */}
      <span
        style={{
          flex: 1,
          fontSize: 'var(--fs-sm, 13px)',
          fontWeight: 'var(--fw-medium, 500)',
          lineHeight: 'var(--lh-normal, 1.5)',
          wordBreak: 'break-word',
        }}
      >
        {toast.message}
      </span>

      {/* Dismiss button */}
      <button
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--c-text-muted, #8891AA)',
          fontSize: 14,
          lineHeight: 1,
          padding: '2px 4px',
          flexShrink: 0,
          borderRadius: 4,
          transition: 'color var(--motion-fast, 100ms)',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--c-text-primary, #F0F2F8)')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--c-text-muted, #8891AA)')}
      >
        ×
      </button>

      {/* Auto-dismiss progress bar (non-errors only) */}
      {toast.variant !== 'error' && (
        <div
          ref={timerBarRef}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            height: 2,
            width: '100%',
            background: iconColor,
            opacity: 0.6,
          }}
        />
      )}
    </div>
  );
}

// ── ToastStack ───────────────────────────────────────────────────────────────
export default function ToastStack() {
  const { toasts, dismiss } = useToastStore();

  return (
    <>
      {/* Keyframe injection — only renders once via <style> */}
      <style>{`
        @keyframes toast-slide-in {
          from { opacity: 0; transform: translateX(100%); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      <div
        aria-label="Notifications"
        style={{
          position: 'fixed',
          top: 'calc(var(--safe-top, 0px) + 16px)',
          right: 'calc(var(--safe-right, 0px) + 16px)',
          zIndex: 'var(--z-toast, 1000)' as any,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          pointerEvents: 'none',
        }}
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </>
  );
}
