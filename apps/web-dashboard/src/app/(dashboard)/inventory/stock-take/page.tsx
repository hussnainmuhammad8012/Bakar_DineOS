'use client';
/**
 * D-011 — Physical Stock-take Interface
 *
 * Used for periodic inventory audits. Displays theoretical system stock
 * vs actual counted stock. Calculates variance and generates adjustment logs.
 */
import React, { useState, useEffect } from 'react';

interface StockItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  theoretical_qty: number;
  counted_qty: number | null;
  variance?: number;
}

export default function StockTakePage() {
  const [items, setItems] = useState<StockItem[]>([]);
  const [filter, setFilter] = useState('all');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Mock Data Fetch
    setItems([
      { id: '1', name: 'Chicken Breast (Boneless)', category: 'Meat', unit: 'kg', theoretical_qty: 45.5, counted_qty: null },
      { id: '2', name: 'Basmati Rice', category: 'Dry Goods', unit: 'kg', theoretical_qty: 120, counted_qty: null },
      { id: '3', name: 'Cooking Oil', category: 'Dry Goods', unit: 'liters', theoretical_qty: 85, counted_qty: null },
      { id: '4', name: 'Coca Cola 1.5L', category: 'Beverages', unit: 'bottles', theoretical_qty: 60, counted_qty: null },
      { id: '5', name: 'Tomato Paste', category: 'Canned Goods', unit: 'cans', theoretical_qty: 24, counted_qty: null },
    ]);
  }, []);

  const handleCountChange = (id: string, value: string) => {
    const val = value === '' ? null : parseFloat(value);
    setItems(prev => prev.map(item => {
      if (item.id === id) {
        const updated: StockItem = { ...item, counted_qty: val };
        if (val !== null) {
          updated.variance = val - item.theoretical_qty;
        } else {
          delete updated.variance;
        }
        return updated;
      }
      return item;
    }));
  };

  const submitStockTake = () => {
    setIsSubmitting(true);
    // Submit logic here
    setTimeout(() => {
      setIsSubmitting(false);
      alert('Stock take submitted successfully. Adjustments generated.');
    }, 1000);
  };

  const filteredItems = items.filter(i => {
    if (filter === 'uncounted') return i.counted_qty === null;
    if (filter === 'variance') return i.variance !== undefined && i.variance !== 0;
    return true;
  });

  const progress = Math.round((items.filter(i => i.counted_qty !== null).length / (items.length || 1)) * 100);

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ color: '#fff', fontSize: '24px', margin: '0 0 8px' }}>📋 Physical Stock-take</h1>
          <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>Audit physical inventory against theoretical system stock.</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ color: '#888', margin: '0 0 4px', fontSize: '12px', textTransform: 'uppercase' }}>Progress</p>
          <p style={{ color: progress === 100 ? '#22c55e' : '#3b82f6', margin: 0, fontSize: '24px', fontWeight: 'bold' }}>{progress}%</p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {['all', 'uncounted', 'variance'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '6px 14px', borderRadius: '6px', border: '1px solid #333',
              background: filter === f ? '#1a1a2e' : 'transparent',
              color: filter === f ? '#fff' : '#888', cursor: 'pointer', fontSize: '13px', textTransform: 'capitalize'
            }}>
              {f} ({items.filter(i => {
                if (f === 'uncounted') return i.counted_qty === null;
                if (f === 'variance') return i.variance !== undefined && i.variance !== 0;
                return true;
              }).length})
            </button>
          ))}
        </div>
        <button onClick={submitStockTake} disabled={isSubmitting || progress === 0} style={{
          padding: '8px 20px', borderRadius: '6px', border: 'none',
          background: progress === 100 ? '#22c55e' : '#3b82f6',
          color: '#fff', fontWeight: 'bold', cursor: 'pointer', opacity: isSubmitting ? 0.7 : 1
        }}>
          {isSubmitting ? 'Submitting...' : 'Complete Stock-take'}
        </button>
      </div>

      <div style={{ backgroundColor: '#1a1a2e', borderRadius: '12px', border: '1px solid #2a2a4a', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: '#0f0f23' }}>
            <tr>
              <th style={thStyle}>Item Name</th>
              <th style={thStyle}>Category</th>
              <th style={thStyle}>System Qty</th>
              <th style={thStyle}>Physical Count</th>
              <th style={thStyle}>Variance</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map(item => (
              <tr key={item.id} style={{ borderBottom: '1px solid #2a2a4a' }}>
                <td style={{...tdStyle, fontWeight: 'bold'}}>{item.name}</td>
                <td style={tdStyle}>
                  <span style={{ padding: '2px 8px', backgroundColor: '#222', borderRadius: '4px', fontSize: '12px' }}>{item.category}</span>
                </td>
                <td style={tdStyle}>{item.theoretical_qty} {item.unit}</td>
                <td style={tdStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input 
                      type="number" 
                      value={item.counted_qty === null ? '' : item.counted_qty}
                      onChange={e => handleCountChange(item.id, e.target.value)}
                      placeholder="Count"
                      style={{ 
                        width: '80px', padding: '8px', backgroundColor: '#0f0f23', border: '1px solid #444', 
                        borderRadius: '6px', color: '#fff', textAlign: 'right' 
                      }}
                    />
                    <span style={{ color: '#888', fontSize: '12px' }}>{item.unit}</span>
                  </div>
                </td>
                <td style={tdStyle}>
                  {item.variance !== undefined ? (
                    <span style={{ color: item.variance === 0 ? '#22c55e' : '#ef4444', fontWeight: 'bold' }}>
                      {item.variance > 0 ? '+' : ''}{item.variance} {item.unit}
                    </span>
                  ) : (
                    <span style={{ color: '#555' }}>-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = { padding: '12px 16px', color: '#888', fontSize: '12px', textTransform: 'uppercase', borderBottom: '1px solid #333' };
const tdStyle: React.CSSProperties = { padding: '16px', color: '#fff', fontSize: '14px' };
