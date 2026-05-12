import React, { useEffect, useState } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { Button } from '@pos/ui-pos';

export default function HoldOrdersScreen() {
  const { setOverlay } = useUIStore();
  const { init, setOrderId } = useActiveOrderStore(); // in a real app, we'd hydrate the full cart
  const [heldOrders, setHeldOrders] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const result = (await window.pos.invoke('pos:order:list_held' as any, {} as any)) as any;
        setHeldOrders(result?.orders || []);
      } catch (err) {
        console.error('Failed to load held orders', err);
      }
    }
    load();
  }, []);

  const handleRecall = (order: any) => {
    // Hydrate store (stub)
    init('OUTLET001', 'day-1', 'reg-1', 'v1');
    setOrderId(order.id);
    setOverlay('main_order');
  };

  return (
    <div style={{ padding: '32px', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <h2>Held Orders</h2>
        <Button variant="ghost" onClick={() => setOverlay('main_order')}>Back to Order</Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
        {heldOrders.length === 0 && <p>No orders on hold.</p>}
        {heldOrders.map(order => (
          <div key={order.id} style={{ 
            background: 'var(--color-surface)', 
            padding: '16px', 
            borderRadius: 'var(--radius)',
            border: '1px solid var(--color-border)',
            cursor: 'pointer'
          }} onClick={() => handleRecall(order)}>
            <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{order.table ?? 'Takeaway'}</div>
            <div style={{ color: 'var(--color-text-muted)', fontSize: '13px', margin: '8px 0' }}>{order.reason || 'No reason'}</div>
            <div style={{ fontSize: '12px', color: 'var(--color-warning)' }}>
              Held {Math.floor((Date.now() - order.held_at) / 60000)} mins ago
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
