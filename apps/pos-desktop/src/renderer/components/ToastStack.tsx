/**
 * ToastStack — POS-007
 *
 * Renders toasts in a fixed top-right stack.
 * Variants: success, warning, error, info.
 * Errors require manual dismiss. All others auto-dismiss after 3 s.
 */
import React, { useEffect, useRef } from 'react';
import { CheckCircle, AlertTriangle, XCircle, Info, X, type LucideIcon } from 'lucide-react';
import { useToastStore, type Toast } from '../hooks/useToast.ts';

const VARIANT_CONFIG: Record<Toast['variant'], { bg: string; accent: string; Icon: LucideIcon }> = {
  success: { bg: 'var(--c-success-bg)', accent: 'var(--c-success)', Icon: CheckCircle },
  warning: { bg: 'var(--c-warning-bg)', accent: 'var(--c-warning)', Icon: AlertTriangle },
  error:   { bg: 'var(--c-danger-bg)',  accent: 'var(--c-danger)',  Icon: XCircle },
  info:    { bg: 'var(--c-info-bg)',    accent: 'var(--c-info)',    Icon: Info },
};

// ── ToastItem ───────────────────────────────────────────────────────────────
function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const cfg = VARIANT_CONFIG[toast.variant];
  const timerBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (toast.variant === 'error') return;
    const bar = timerBarRef.current;
    if (!bar) return;
    const raf = requestAnimationFrame(() => { bar.style.transition = 'width 3000ms linear'; bar.style.width = '0%'; });
    return () => cancelAnimationFrame(raf);
  }, [toast.variant]);

  return (
    <div role="alert" aria-live="assertive" style={{
      position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '10px 12px', borderRadius: 'var(--radius-md)',
      background: cfg.bg, borderLeft: `3px solid ${cfg.accent}`,
      minWidth: 260, maxWidth: 360, pointerEvents: 'all',
      animation: 'toast-slide-in var(--motion-slow, 300ms) forwards',
    }}>
      <cfg.Icon size={15} color={cfg.accent} style={{ flexShrink: 0, marginTop: 1 }} />
      <span style={{ flex: 1, fontSize: 'var(--fs-secondary)', fontWeight: 500, color: 'var(--c-text-primary)', lineHeight: 1.5, wordBreak: 'break-word' }}>
        {toast.message}
      </span>
      <button aria-label="Dismiss" onClick={() => onDismiss(toast.id)} className="btn-icon" style={{ flexShrink: 0 }}>
        <X size={12} />
      </button>
      {toast.variant !== 'error' && (
        <div ref={timerBarRef} style={{ position: 'absolute', bottom: 0, left: 0, height: 2, width: '100%', background: cfg.accent, opacity: 0.5 }} />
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
