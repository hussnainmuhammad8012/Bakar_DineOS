/**
 * PinOverrideModal — POS-017
 *
 * Collects:
 *   - manager_user_id (dropdown of managers on shift)
 *   - manager_pin (4–6 digit PIN)
 *   - reason (free text, min 5 chars)
 *
 * POSTs to pos:users:pin_override IPC channel.
 * Returns the single-use override_token to the caller via onSuccess.
 *
 * Usage:
 *   <PinOverrideModal
 *     permission="order:void"
 *     onSuccess={(token) => doVoid(orderId, token)}
 *     onClose={() => setShowModal(false)}
 *   />
 */
import React, { useState, useEffect, useRef } from 'react';
import { useToast } from '../hooks/useToast.ts';

interface Manager {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface PinOverrideModalProps {
  permission: string;
  actionLabel?: string | undefined;
  onSuccess: (overrideToken: string) => void;
  onClose: () => void;
}

export default function PinOverrideModal({
  permission,
  actionLabel = 'Perform Action',
  onSuccess,
  onClose,
}: PinOverrideModalProps) {
  const { toast } = useToast();
  const pinRef = useRef<HTMLInputElement>(null);

  const [managers, setManagers] = useState<Manager[]>([]);
  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingManagers, setIsLoadingManagers] = useState(true);

  // Load managers on shift
  useEffect(() => {
    async function fetchManagers() {
      setIsLoadingManagers(true);
      try {
        const data = await window.pos.invoke('pos:users:get_managers_on_shift' as any, undefined);
        setManagers((data as Manager[]) ?? []);
        if ((data as Manager[]).length === 1) {
          setSelectedManagerId((data as Manager[])[0]!.id);
        }
      } catch (err: any) {
        toast(`Could not load managers: ${err.message}`, 'error');
      } finally {
        setIsLoadingManagers(false);
      }
    }
    fetchManagers();
  }, []);

  // Focus PIN input after manager selected
  useEffect(() => {
    if (selectedManagerId && pinRef.current) {
      pinRef.current.focus();
    }
  }, [selectedManagerId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedManagerId) { toast('Select a manager', 'warning'); return; }
    if (pin.length < 4) { toast('PIN must be 4–6 digits', 'warning'); return; }
    if (reason.trim().length < 5) { toast('Reason must be at least 5 characters', 'warning'); return; }

    setIsLoading(true);
    try {
      const result = await window.pos.invoke('pos:users:pin_override', {
        permission_key: permission,
        manager_user_id: selectedManagerId,
        manager_pin: pin,
        reason: reason.trim(),
      });
      onSuccess((result as any).override_token);
      onClose();
    } catch (err: any) {
      const msg = err.message ?? 'Override failed';
      if (msg.includes('403') || msg.toLowerCase().includes('forbidden')) {
        toast('Incorrect PIN or insufficient permissions', 'error');
      } else {
        toast(msg, 'error');
      }
      setPin('');
      pinRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manager PIN Override"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 600,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        style={{
          background: 'var(--c-surface, #1A1D27)',
          border: '1px solid var(--c-border-strong, #3D4360)',
          borderRadius: 'var(--radius-xl, 20px)',
          boxShadow: 'var(--shadow-modal, 0 24px 64px rgba(0,0,0,0.7))',
          padding: 28,
          width: 420,
          maxWidth: '95vw',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 20 }}>🔐</span>
              <h3 style={{ margin: 0, fontSize: 'var(--fs-lg, 20px)', fontWeight: 700, color: 'var(--c-text-primary, #F0F2F8)' }}>
                Manager Approval Required
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: 'var(--fs-sm, 13px)', color: 'var(--c-text-muted, #8891AA)' }}>
              {actionLabel} requires manager authorization
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--c-text-muted, #8891AA)', fontSize: 20, lineHeight: 1, padding: 4, flexShrink: 0 }}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Manager selector */}
          <div>
            <label style={labelStyle}>Manager on Shift</label>
            {isLoadingManagers ? (
              <div style={{ padding: '10px 12px', background: 'var(--c-surface-2, #22263A)', borderRadius: 8, color: 'var(--c-text-muted, #8891AA)', fontSize: 13 }}>
                Loading managers…
              </div>
            ) : managers.length === 0 ? (
              <div style={{ padding: '10px 12px', background: 'rgba(220,38,38,0.1)', border: '1px solid var(--c-status-error, #DC2626)', borderRadius: 8, color: 'var(--c-status-error, #DC2626)', fontSize: 13 }}>
                No managers currently on shift
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {managers.map((mgr) => (
                  <button
                    key={mgr.id}
                    type="button"
                    onClick={() => setSelectedManagerId(mgr.id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 12px', borderRadius: 10,
                      border: selectedManagerId === mgr.id
                        ? '2px solid var(--c-action-primary, #1F7A4D)'
                        : '1px solid var(--c-border, #2E3347)',
                      background: selectedManagerId === mgr.id
                        ? 'rgba(31,122,77,0.12)'
                        : 'var(--c-surface-2, #22263A)',
                      cursor: 'pointer', textAlign: 'left',
                      transition: 'all var(--motion-fast, 100ms)',
                    }}
                  >
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--c-surface-3, #2A2F45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
                      {mgr.avatar_url
                        ? <img src={mgr.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                        : '👤'}
                    </div>
                    <div>
                      <div style={{ fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, color: 'var(--c-text-primary, #F0F2F8)' }}>
                        {mgr.display_name ?? mgr.full_name}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--c-text-muted, #8891AA)' }}>Manager</div>
                    </div>
                    {selectedManagerId === mgr.id && (
                      <span style={{ marginLeft: 'auto', color: 'var(--c-action-primary, #1F7A4D)', fontSize: 16 }}>✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* PIN input */}
          <div>
            <label style={labelStyle}>Manager PIN</label>
            <input
              ref={pinRef}
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4–6 digit PIN"
              disabled={!selectedManagerId}
              style={{
                ...inputStyle,
                letterSpacing: pin ? '0.4em' : 'normal',
                fontSize: pin ? 'var(--fs-xl, 24px)' : 'var(--fs-sm, 13px)',
                opacity: !selectedManagerId ? 0.5 : 1,
              }}
            />
          </div>

          {/* Reason */}
          <div>
            <label style={labelStyle}>Reason <span style={{ color: 'var(--c-text-muted, #8891AA)', fontWeight: 400 }}>(required)</span></label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this action needed?"
              rows={2}
              maxLength={500}
              style={{ ...inputStyle, resize: 'vertical', minHeight: 60, fontFamily: 'inherit' }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1, minHeight: 48, borderRadius: 10,
                background: 'var(--c-surface-2, #22263A)',
                border: '1px solid var(--c-border, #2E3347)',
                color: 'var(--c-text-secondary, #C5CAD8)',
                fontSize: 'var(--fs-sm, 13px)', fontWeight: 600, cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !selectedManagerId || pin.length < 4 || reason.trim().length < 5}
              style={{
                flex: 2, minHeight: 48, borderRadius: 10,
                background: 'var(--c-action-primary, #1F7A4D)',
                border: 'none', color: '#fff',
                fontSize: 'var(--fs-sm, 13px)', fontWeight: 700,
                cursor: isLoading ? 'not-allowed' : 'pointer',
                opacity: (isLoading || !selectedManagerId || pin.length < 4 || reason.trim().length < 5) ? 0.5 : 1,
                transition: 'opacity var(--motion-fast, 100ms)',
              }}
            >
              {isLoading ? '⏳ Verifying…' : '🔓 Authorize'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--c-text-disabled, #5A6175)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  background: 'var(--c-surface-2, #22263A)',
  border: '1px solid var(--c-border, #2E3347)',
  borderRadius: 8,
  color: 'var(--c-text-primary, #F0F2F8)',
  fontSize: 'var(--fs-sm, 13px)',
  fontFamily: 'inherit',
  outline: 'none',
  boxSizing: 'border-box',
};
