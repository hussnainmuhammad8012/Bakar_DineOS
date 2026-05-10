import React, { useState } from 'react';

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
    <div className="activation-screen">
      <div className="activation-card">
        <div className="activation-header">
          <div className="logo-placeholder">D</div>
          <h1>Dine-OS Activation</h1>
          <p>Please enter your activation key to link this device to your outlet.</p>
        </div>

        <form onSubmit={handleActivate} className="activation-form">
          <div className="form-group">
            <label>Activation Key</label>
            <input
              type="text"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
              disabled={isActivating}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label>Device Label</label>
            <input
              type="text"
              placeholder="e.g. Counter 1"
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              disabled={isActivating}
            />
          </div>

          {error && <div className="activation-error">{error}</div>}

          <button 
            type="submit" 
            className={`btn btn-primary btn-block ${isActivating ? 'loading' : ''}`}
            disabled={isActivating || !licenseKey}
          >
            {isActivating ? 'Activating...' : 'Activate Device'}
          </button>
        </form>

        <div className="activation-footer">
          <p>Need help? Contact support@dineos.pk</p>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .activation-screen {
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #0f172a;
          color: white;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .activation-card {
          width: 400px;
          padding: 40px;
          background: #1e293b;
          border-radius: 12px;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
        }
        .activation-header {
          text-align: center;
          margin-bottom: 32px;
        }
        .logo-placeholder {
          width: 64px;
          height: 64px;
          background: #3b82f6;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 32px;
          font-weight: bold;
          margin: 0 auto 16px;
        }
        .activation-header h1 {
          font-size: 24px;
          margin: 0 0 8px;
        }
        .activation-header p {
          color: #94a3b8;
          font-size: 14px;
        }
        .form-group {
          margin-bottom: 20px;
        }
        .form-group label {
          display: block;
          margin-bottom: 8px;
          font-size: 14px;
          color: #cbd5e1;
        }
        .form-group input {
          width: 100%;
          padding: 12px;
          background: #0f172a;
          border: 1px solid #334155;
          border-radius: 6px;
          color: white;
          font-size: 16px;
        }
        .form-group input:focus {
          outline: none;
          border-color: #3b82f6;
          ring: 2px solid #3b82f6;
        }
        .activation-error {
          background: #450a0a;
          color: #f87171;
          padding: 12px;
          border-radius: 6px;
          font-size: 13px;
          margin-bottom: 20px;
          border: 1px solid #7f1d1d;
        }
        .btn-block {
          width: 100%;
          padding: 14px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          border: none;
          border-radius: 6px;
          transition: background 0.2s;
        }
        .btn-primary {
          background: #3b82f6;
          color: white;
        }
        .btn-primary:hover:not(:disabled) {
          background: #2563eb;
        }
        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .activation-footer {
          margin-top: 32px;
          text-align: center;
          color: #64748b;
          font-size: 12px;
        }
      `}} />
    </div>
  );
}
