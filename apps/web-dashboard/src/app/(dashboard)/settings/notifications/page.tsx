'use client';
/**
 * D-012 — Notification Preferences
 *
 * Allows users to configure which critical alerts they receive
 * and via which channels (Push, Email, In-App).
 */
import React, { useState } from 'react';

interface NotificationSetting {
  id: string;
  title: string;
  description: string;
  channels: {
    push: boolean;
    email: boolean;
    in_app: boolean;
  };
}

export default function NotificationPreferencesPage() {
  const [settings, setSettings] = useState<NotificationSetting[]>([
    { id: 'branch_offline', title: 'Branch Offline', description: 'Alert when a POS device goes offline for > 5 minutes.', channels: { push: true, email: true, in_app: true } },
    { id: 'void_request', title: 'Void Requests', description: 'Requires approval when a cashier requests to void an order.', channels: { push: true, email: false, in_app: true } },
    { id: 'cash_discrepancy', title: 'Cash Discrepancy', description: 'Alert when shift close cash count differs significantly from system.', channels: { push: true, email: true, in_app: true } },
    { id: 'fbr_failure', title: 'FBR Sync Failures', description: 'Alert when fiscal invoices fail to submit to tax authorities.', channels: { push: false, email: true, in_app: true } },
    { id: 'revenue_milestone', title: 'Revenue Milestones', description: 'Daily/Weekly revenue summaries and milestone achievements.', channels: { push: false, email: false, in_app: true } },
  ]);

  const [isSaving, setIsSaving] = useState(false);

  const toggleChannel = (settingId: string, channel: 'push' | 'email' | 'in_app') => {
    setSettings(prev => prev.map(s => {
      if (s.id === settingId) {
        return { ...s, channels: { ...s.channels, [channel]: !s.channels[channel] } };
      }
      return s;
    }));
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      alert('Preferences saved successfully!');
    }, 800);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '800px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ color: '#fff', fontSize: '24px', margin: '0 0 8px' }}>🔔 Notification Preferences</h1>
          <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>Configure how you want to be alerted for critical events.</p>
        </div>
        <button onClick={handleSave} disabled={isSaving} style={{
          padding: '10px 24px', backgroundColor: '#3b82f6', color: '#fff', border: 'none',
          borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', opacity: isSaving ? 0.7 : 1
        }}>
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>

      <div style={{ backgroundColor: '#1a1a2e', borderRadius: '12px', border: '1px solid #2a2a4a', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: '#0f0f23' }}>
            <tr>
              <th style={thStyle}>Event Type</th>
              <th style={{...thStyle, textAlign: 'center'}}>Push (Mobile)</th>
              <th style={{...thStyle, textAlign: 'center'}}>Email</th>
              <th style={{...thStyle, textAlign: 'center'}}>In-App</th>
            </tr>
          </thead>
          <tbody>
            {settings.map(setting => (
              <tr key={setting.id} style={{ borderBottom: '1px solid #2a2a4a' }}>
                <td style={tdStyle}>
                  <p style={{ margin: '0 0 4px', fontWeight: 'bold', color: '#fff' }}>{setting.title}</p>
                  <p style={{ margin: 0, fontSize: '12px', color: '#888' }}>{setting.description}</p>
                </td>
                <td style={{...tdStyle, textAlign: 'center'}}>
                  <Toggle checked={setting.channels.push} onChange={() => toggleChannel(setting.id, 'push')} />
                </td>
                <td style={{...tdStyle, textAlign: 'center'}}>
                  <Toggle checked={setting.channels.email} onChange={() => toggleChannel(setting.id, 'email')} />
                </td>
                <td style={{...tdStyle, textAlign: 'center'}}>
                  <Toggle checked={setting.channels.in_app} onChange={() => toggleChannel(setting.id, 'in_app')} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean, onChange: () => void }) {
  return (
    <label style={{ position: 'relative', display: 'inline-block', width: '40px', height: '20px', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={onChange} style={{ opacity: 0, width: 0, height: 0 }} />
      <span style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: checked ? '#22c55e' : '#333', borderRadius: '20px',
        transition: '0.3s'
      }}>
        <span style={{
          position: 'absolute', height: '14px', width: '14px', left: checked ? '22px' : '3px', bottom: '3px',
          backgroundColor: 'white', borderRadius: '50%', transition: '0.3s'
        }} />
      </span>
    </label>
  );
}

const thStyle: React.CSSProperties = { padding: '16px', color: '#888', fontSize: '13px', textTransform: 'uppercase', borderBottom: '1px solid #333' };
const tdStyle: React.CSSProperties = { padding: '16px', verticalAlign: 'middle' };
