import React, { useState } from 'react';
import { KeyRound, Monitor, AlertCircle } from 'lucide-react';

export default function ActivationScreen() {
  const [licenseKey, setLicenseKey] = useState('');
  const [deviceLabel, setDeviceLabel] = useState('Main Counter');
  const [error, setError] = useState('');
  const [isActivating, setIsActivating] = useState(false);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseKey || !deviceLabel) return;

    setIsActivating(true);
    setError('');

    try {
      // 1. Handshake with API
      const response = await window.pos.invoke('pos:auth:activate', {
        licenseKey,
        deviceLabel,
        fingerprint: 'DEV-FINGERPRINT-' + Math.random().toString(36).substring(7),
      });

      console.log('[Activation] Success:', response);
      
      // 2. Refresh app to start sync engine and show login
      window.location.reload();
    } catch (err: any) {
      setError(err.message || 'Activation failed. Please check your key.');
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="app-root" style={{ background: 'var(--c-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        width: '420px', background: 'var(--c-surface)', borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--c-border)', boxShadow: 'var(--c-shadow-modal)', padding: 'var(--space-6)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-5)' }}>
          <div style={{
            width: '64px', height: '64px', background: 'var(--c-primary)', color: 'var(--c-primary-fg)',
            borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto var(--space-3)'
          }}>
            <KeyRound size={32} />
          </div>
          <h1 style={{ fontSize: 'var(--fs-page)', fontWeight: 700, margin: '0 0 var(--space-1)', color: 'var(--c-text-primary)' }}>
            Dine-OS Activation
          </h1>
          <p style={{ color: 'var(--c-text-muted)', fontSize: 'var(--fs-secondary)' }}>
            Please enter your activation key to link this device to your outlet.
          </p>
        </div>

        <form onSubmit={handleActivate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Activation Key</label>
            <div style={{ position: 'relative' }}>
              <KeyRound size={16} className="text-secondary" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                disabled={isActivating}
                autoFocus
                style={{
                  width: '100%', padding: '10px 12px 10px 36px', background: 'var(--c-surface-2)',
                  border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)',
                  color: 'var(--c-text-primary)', fontSize: 'var(--fs-standard)', outline: 'none'
                }}
              />
            </div>
          </div>

          <div>
            <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Device Label</label>
            <div style={{ position: 'relative' }}>
              <Monitor size={16} className="text-secondary" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="e.g. Counter 1"
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                disabled={isActivating}
                style={{
                  width: '100%', padding: '10px 12px 10px 36px', background: 'var(--c-surface-2)',
                  border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)',
                  color: 'var(--c-text-primary)', fontSize: 'var(--fs-standard)', outline: 'none'
                }}
              />
            </div>
          </div>

          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
              background: 'var(--c-danger-bg)', border: '1px solid rgba(239, 68, 68, 0.2)',
              color: 'var(--c-danger)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)',
              fontSize: 'var(--fs-secondary)'
            }}>
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={isActivating || !licenseKey}
            style={{ height: '44px', fontSize: 'var(--fs-section)', marginTop: 'var(--space-2)' }}
          >
            {isActivating ? 'Activating...' : 'Activate Device'}
          </button>
        </form>

        <div style={{ marginTop: 'var(--space-5)', textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 'var(--fs-label)' }}>
          <p>Need help? Contact support@dineos.pk</p>
        </div>
      </div>
    </div>
  );
}
