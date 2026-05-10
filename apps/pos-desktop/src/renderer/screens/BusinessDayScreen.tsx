import React, { useState } from 'react';
import { useUIStore, useSyncStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { OfflineBanner, Keypad, Modal } from '@pos/ui-pos';

export default function BusinessDayScreen() {
  const { setOverlay } = useUIStore();
  const [openingCash, setOpeningCash] = useState('0');
  const [managerPin, setManagerPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleStart = async () => {
    setIsProcessing(true);
    setError('');
    try {
      await window.pos.invoke('pos:business_day:open', {
        outlet_id: 'OUTLET001', // Should come from tenant config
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

  return (
    <div className="login-screen" style={{ justifyContent: 'center', alignItems: 'center' }}>
      <OfflineBanner isOnline={useSyncStore.getState().is_online} outboxDepth={useSyncStore.getState().outbox_depth} />
      
      <div className="modal-card" style={{ width: '480px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '24px' }}>Open Business Day</h2>
        
        <div className="meta-field" style={{ marginBottom: '16px' }}>
          <label>Date (Server PKT)</label>
          <div className="meta-value" style={{ fontSize: '18px' }}>{new Date().toISOString().split('T')[0]}</div>
        </div>

        <div className="meta-field" style={{ marginBottom: '16px' }}>
          <label>Opening Cash Float (PKR)</label>
          <input 
            type="number" 
            className="modal-input" 
            value={openingCash} 
            onChange={e => setOpeningCash(e.target.value)} 
          />
        </div>

        <div className="meta-field" style={{ marginBottom: '24px' }}>
          <label>Manager PIN</label>
          <input 
            type="password" 
            className="modal-input" 
            value={managerPin} 
            onChange={e => setManagerPin(e.target.value)}
            maxLength={6}
          />
        </div>

        {error && <div className="pin-error" style={{ marginBottom: '16px', textAlign: 'center' }}>{error}</div>}

        <button 
          className="btn btn-primary" 
          style={{ width: '100%' }} 
          onClick={handleStart}
          disabled={isProcessing || !managerPin}
        >
          {isProcessing ? 'Starting...' : 'Start Day'}
        </button>
      </div>
    </div>
  );
}
