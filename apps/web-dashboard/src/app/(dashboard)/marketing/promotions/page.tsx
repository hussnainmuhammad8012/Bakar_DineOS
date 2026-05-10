'use client';
/**
 * D-009 — Promotions & Campaigns UI
 *
 * Dashboard interface to create and manage discount campaigns.
 * Supports percentage discounts, fixed amount discounts, and BOGO.
 * Campaigns can be scheduled and tied to specific outlets.
 */
import React, { useState, useEffect } from 'react';

interface Promotion {
  id: string;
  name: string;
  type: 'percentage' | 'fixed' | 'bogo';
  value: number; // % or PKR amount
  start_date: string;
  end_date: string | null;
  min_order_amount?: number;
  promo_code?: string;
  is_active: boolean;
}

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Promotion>>({
    name: '', type: 'percentage', value: 10, start_date: new Date().toISOString().split('T')[0]!, is_active: true
  });

  useEffect(() => {
    // In a real app, fetch from /api/v1/promotions
    // Mocking data for UI
    setPromotions([
      { id: '1', name: 'Summer Special 20%', type: 'percentage', value: 20, start_date: '2026-06-01', end_date: '2026-08-31', is_active: true },
      { id: '2', name: 'Flat Rs 500 Off', type: 'fixed', value: 500, start_date: '2026-05-01', end_date: null, min_order_amount: 2000, is_active: true },
      { id: '3', name: 'Eid BOGO Deals', type: 'bogo', value: 0, start_date: '2026-04-10', end_date: '2026-04-15', is_active: false },
    ]);
    setLoading(false);
  }, []);

  const handleSave = () => {
    const newPromo = {
      ...formData,
      id: String(Date.now()),
    } as Promotion;
    
    setPromotions([newPromo, ...promotions]);
    setShowModal(false);
    setFormData({ name: '', type: 'percentage', value: 10, start_date: new Date().toISOString().split('T')[0]!, is_active: true });
  };

  const getTypeLabel = (type: string, value: number) => {
    if (type === 'percentage') return `${value}% Off`;
    if (type === 'fixed') return `Rs ${value} Off`;
    if (type === 'bogo') return 'Buy 1 Get 1';
    return '';
  };

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ color: '#fff', fontSize: '24px', margin: 0 }}>🎉 Promotions & Campaigns</h1>
        <button 
          onClick={() => setShowModal(true)}
          style={{ padding: '10px 20px', backgroundColor: '#22c55e', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          + Create Campaign
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#888' }}>Loading promotions...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {promotions.map(promo => (
            <div key={promo.id} style={{
              backgroundColor: '#1a1a2e', padding: '20px', borderRadius: '12px', border: '1px solid #2a2a4a',
              opacity: promo.is_active ? 1 : 0.6
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <h3 style={{ color: '#fff', margin: '0 0 8px', fontSize: '18px' }}>{promo.name}</h3>
                <span style={{ 
                  padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold',
                  backgroundColor: promo.is_active ? 'rgba(34,197,94,0.2)' : 'rgba(136,136,136,0.2)',
                  color: promo.is_active ? '#22c55e' : '#888'
                }}>
                  {promo.is_active ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
              
              <p style={{ color: '#3b82f6', fontWeight: 'bold', fontSize: '16px', margin: '0 0 16px' }}>
                {getTypeLabel(promo.type, promo.value)}
              </p>

              <div style={{ fontSize: '13px', color: '#888', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span>📅 {promo.start_date} to {promo.end_date || 'Forever'}</span>
                {promo.min_order_amount && <span>💰 Min Order: Rs {promo.min_order_amount}</span>}
                {promo.promo_code && <span>🎟️ Code: {promo.promo_code}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#1a1a2e', padding: '24px', borderRadius: '12px', width: '400px', border: '1px solid #333' }}>
            <h2 style={{ color: '#fff', margin: '0 0 20px' }}>New Campaign</h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={labelStyle}>Campaign Name</label>
                <input style={inputStyle} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Summer Sale" />
              </div>
              
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Discount Type</label>
                  <select style={inputStyle} value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}>
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (Rs)</option>
                    <option value="bogo">Buy 1 Get 1</option>
                  </select>
                </div>
                {formData.type !== 'bogo' && (
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>Value</label>
                    <input style={inputStyle} type="number" value={formData.value} onChange={e => setFormData({...formData, value: Number(e.target.value)})} />
                  </div>
                )}
              </div>

              <div>
                <label style={labelStyle}>Start Date</label>
                <input style={inputStyle} type="date" value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
                <button onClick={() => setShowModal(false)} style={{ padding: '10px 16px', background: 'transparent', color: '#888', border: 'none', cursor: 'pointer' }}>Cancel</button>
                <button onClick={handleSave} style={{ padding: '10px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Save Campaign</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: 'block', color: '#888', fontSize: '12px', marginBottom: '6px' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px', backgroundColor: '#0f0f23', border: '1px solid #333', borderRadius: '6px', color: '#fff', fontSize: '14px' };
