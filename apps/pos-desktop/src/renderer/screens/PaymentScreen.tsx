import React, { useState, useCallback } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useUIStore } from '../stores/index.ts';
import { ulid } from '@pos/sync-protocol';
import ReceiptPrint from '../components/ReceiptPrint.tsx';

const METHODS = ['cash', 'card', 'jazzcash', 'easypaisa', 'sadapay', 'split', 'due_tab'] as const;
type Method = typeof METHODS[number];

const METHOD_LABELS: Record<Method, string> = {
  cash: 'Cash', card: 'Card', jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa', sadapay: 'SadaPay', split: 'Split', due_tab: 'Due Tab',
};

const CASH_DENOMS = [50, 100, 500, 1000];

function fmtPkr(n: number) {
  return `Rs. ${n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PaymentScreen() {
  const { order, clear } = useActiveOrderStore();
  const { setOverlay } = useUIStore();
  const [method, setMethod] = useState<Method>('cash');
  const [tendered, setTendered] = useState(order.total);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [walletQr, setWalletQr] = useState('');
  const [splitParts, setSplitParts] = useState<{ method: string; amount: number }[]>([{ method: 'cash', amount: order.total }]);
  const [showReceipt, setShowReceipt] = useState(false);

  const changeDue = method === 'cash' ? Math.max(0, tendered - order.total) : 0;

  const handleConfirm = useCallback(async () => {
    setIsProcessing(true);
    setError('');
    try {
      if (!order.id) throw new Error('No active order');

      if (['jazzcash', 'easypaisa', 'sadapay'].includes(method)) {
        const { qr_url } = await window.pos.invoke('pos:payment:wallet_initiate', {
          order_id: order.id, method, amount: order.total,
        });
        setWalletQr(qr_url);
        return;
      }

      if (method === 'split') {
        const splitSum = splitParts.reduce((s, p) => s + p.amount, 0);
        if (Math.abs(splitSum - order.total) > 0.01) {
          throw new Error(`Split total ${fmtPkr(splitSum)} does not equal order total ${fmtPkr(order.total)}`);
        }
      }

      await window.pos.invoke('pos:payment:tender', {
        order_id: order.id,
        method,
        amount: method === 'cash' ? tendered : order.total,
        ...(method === 'split' ? { split_parts: splitParts } : {}),
      });

      setShowReceipt(true);
    } catch (err: any) {
      setError(err.message ?? 'Payment failed');
    } finally {
      setIsProcessing(false);
    }
  }, [order, method, tendered, splitParts]);

  return (
    <>
      {/* ── Modal backdrop ── */}
      <div
        onClick={() => setOverlay('main_order')}
        style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)',
        }}
      />

      {/* ── Modal dialog ── */}
      <div style={{
        position: 'fixed', inset: 0, zIndex: 201,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        pointerEvents: 'none',
      }}>
        <div
          onClick={e => e.stopPropagation()}
          style={{
            pointerEvents: 'all',
            width: 780, maxWidth: '96vw', maxHeight: '90vh',
            background: 'var(--c-surface)',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--c-border)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 20px', borderBottom: '1px solid var(--c-border)',
            background: 'var(--c-surface-2)',
          }}>
            <div>
              <div style={{ fontSize: 'var(--fs-section)', fontWeight: 700, color: 'var(--c-text-primary)' }}>Process Payment</div>
              <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', marginTop: 2 }}>Order #{order.id?.slice(-6) ?? 'DRAFT'}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)' }}>Total Due</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--c-primary)' }}>{fmtPkr(order.total)}</div>
            </div>
          </div>

          {/* Body: two columns */}
          <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

            {/* Left: Order summary + method picker */}
            <div style={{
              width: 240, borderRight: '1px solid var(--c-border)',
              display: 'flex', flexDirection: 'column', overflowY: 'auto',
            }}>
              {/* Order summary */}
              <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--c-border)' }}>
                <div style={{ fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--c-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Order Summary</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 'var(--fs-standard)', color: 'var(--c-text-secondary)' }}>
                  <span>Subtotal</span><span>{fmtPkr(order.subtotal)}</span>
                </div>
                {order.discount_pct > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 'var(--fs-standard)', color: 'var(--c-success)' }}>
                    <span>Discount ({order.discount_pct}%)</span><span>-{fmtPkr(order.discountAmount)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--c-border)', fontSize: 'var(--fs-standard)', fontWeight: 700, color: 'var(--c-text-primary)' }}>
                  <span>Total</span><span>{fmtPkr(order.total)}</span>
                </div>
              </div>

              {/* Payment method picker */}
              <div style={{ padding: '14px 16px', flex: 1 }}>
                <div style={{ fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--c-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Payment Method</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {METHODS.map(m => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      style={{
                        padding: '9px 12px', borderRadius: 'var(--radius-sm)',
                        border: `1px solid ${method === m ? 'var(--c-primary)' : 'var(--c-border)'}`,
                        background: method === m ? 'var(--c-primary)' : 'transparent',
                        color: method === m ? 'var(--c-primary-fg)' : 'var(--c-text-primary)',
                        fontSize: 'var(--fs-standard)', fontWeight: 500, cursor: 'pointer',
                        textAlign: 'left', transition: 'all var(--motion-fast)',
                      }}
                    >
                      {METHOD_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Active payment panel */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px', overflowY: 'auto' }}>
              <div style={{ fontSize: 'var(--fs-standard)', fontWeight: 600, color: 'var(--c-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                {METHOD_LABELS[method]} Payment
              </div>

              <div style={{ flex: 1 }}>
                {method === 'cash' && <CashPanel total={order.total} tendered={tendered} changeDue={changeDue} onTenderChange={setTendered} />}
                {method === 'card' && <CardPanel />}
                {['jazzcash', 'easypaisa', 'sadapay'].includes(method) && walletQr && <WalletPanel qrUrl={walletQr} orderId={order.id!} onSuccess={() => { clear(); setOverlay('main_order'); }} />}
                {['jazzcash', 'easypaisa', 'sadapay'].includes(method) && !walletQr && (
                  <div style={{ color: 'var(--c-text-secondary)', fontSize: 'var(--fs-standard)', padding: '20px 0' }}>
                    Click <strong>Confirm Payment</strong> to generate the QR code for {METHOD_LABELS[method]}.
                  </div>
                )}
                {method === 'split' && <SplitPanel total={order.total} onChange={setSplitParts} />}
                {method === 'due_tab' && (
                  <div style={{ color: 'var(--c-text-secondary)', fontSize: 'var(--fs-standard)', padding: '20px 0' }}>
                    This order will be added to the customer's due tab.
                  </div>
                )}
              </div>

              {error && (
                <div style={{ color: 'var(--c-danger)', background: 'var(--c-danger-bg)', padding: '10px 12px', borderRadius: 'var(--radius-md)', fontSize: 'var(--fs-standard)', marginTop: 12 }}>
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div style={{
            display: 'flex', gap: 10, padding: '14px 20px',
            borderTop: '1px solid var(--c-border)', background: 'var(--c-surface-2)',
          }}>
            <button className="btn btn-secondary" onClick={() => setOverlay('main_order')} style={{ flex: 1, height: 42 }}>Cancel</button>
            <button
              className="btn btn-primary"
              onClick={handleConfirm}
              style={{ flex: 2, height: 42 }}
              disabled={isProcessing || (method === 'cash' && tendered < order.total) || (method === 'split' && Math.abs(splitParts.reduce((s, p) => s + p.amount, 0) - order.total) > 0.01)}
            >
              {isProcessing ? 'Processing...' : 'Confirm Payment'}
            </button>
          </div>
        </div>
      </div>

      {showReceipt && (
        <ReceiptPrint
          data={{
            bill_number: order.id ?? 'DRAFT',
            order_id: order.id ?? '',
            order_number: order.id ?? 'DRAFT',
            outlet_name: order.outlet_id,
            order_type: order.order_type,
            table_number: order.table_id,
            customer_name: order.customer_id,
            cashier_name: order.waiter_user_id ?? 'Cashier',
            date: new Date().toISOString(),
            items: order.items.map((it: any) => ({
              name: it.name,
              qty: it.qty,
              unit_price: it.unit_price,
              line_total: it.lineTotal,
            })),
            subtotal: order.subtotal,
            discount_pct: order.discount_pct,
            discount_amount: order.discountAmount,
            total: order.total,
            tendered: tendered,
            change_due: method === 'cash' ? Math.max(0, tendered - order.total) : 0,
            tenders: method === 'split' ? splitParts : [{ method, amount: method === 'cash' ? tendered : order.total }],
          }}
          onClose={() => {
            setShowReceipt(false);
            clear();
            setOverlay('main_order');
          }}
        />
      )}
    </>
  );
}

function CashPanel({ total, tendered, changeDue, onTenderChange }: { total: number; tendered: number; changeDue: number; onTenderChange: (v: number) => void; }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div>
        <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Amount Tendered</label>
        <input
          type="number"
          value={tendered || ''}
          onChange={e => onTenderChange(Number(e.target.value))}
          style={{ width: '100%', fontSize: 'var(--fs-page)', padding: 'var(--space-2) var(--space-3)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-primary)', borderRadius: 'var(--radius-md)' }}
        />
      </div>
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        {CASH_DENOMS.map(d => (
          <button key={d} className="btn btn-secondary" onClick={() => onTenderChange(d)}>+{d}</button>
        ))}
        <button className="btn btn-primary" onClick={() => onTenderChange(total)}>Exact Amount</button>
      </div>
      <div style={{ background: 'var(--c-success-bg)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: 'var(--c-success)', fontWeight: 500 }}>Change Due</span>
        <span style={{ color: 'var(--c-success)', fontSize: 'var(--fs-section)', fontWeight: 600 }}>{fmtPkr(changeDue)}</span>
      </div>
    </div>
  );
}

function CardPanel() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div>
        <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Approval Code</label>
        <input type="text" placeholder="e.g. 123456" style={{ width: '100%', padding: 'var(--space-2) var(--space-3)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-primary)', borderRadius: 'var(--radius-md)', fontSize: 'var(--fs-standard)' }} />
      </div>
      <div>
        <label className="text-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>Card Last-4</label>
        <input type="text" maxLength={4} placeholder="XXXX" style={{ width: '100%', padding: 'var(--space-2) var(--space-3)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-primary)', borderRadius: 'var(--radius-md)', fontSize: 'var(--fs-standard)' }} />
      </div>
    </div>
  );
}

function WalletPanel({ qrUrl, orderId, onSuccess }: { qrUrl: string; orderId: string; onSuccess: () => void }) {
  const [status, setStatus] = useState<'pending' | 'success' | 'failed'>('pending');

  React.useEffect(() => {
    let tries = 0;
    const poll = setInterval(async () => {
      tries++;
      try {
        const { status: s } = await window.pos.invoke('pos:payment:wallet_verify', { reference: orderId });
        if (s === 'success') { setStatus('success'); clearInterval(poll); onSuccess(); }
        if (s === 'failed') { setStatus('failed'); clearInterval(poll); }
      } catch {}
      if (tries >= 60) { setStatus('failed'); clearInterval(poll); }
    }, 1500);
    return () => clearInterval(poll);
  }, []);

  return (
    <div style={{ textAlign: 'center' }}>
      {status === 'pending' && (
        <>
          <img src={qrUrl} alt="QR" style={{ width: 200, height: 200, borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-3)' }} />
          <p className="text-secondary">Scan to pay. Waiting for confirmation...</p>
        </>
      )}
      {status === 'success' && <div style={{ color: 'var(--c-success)', fontSize: 'var(--fs-section)', fontWeight: 500 }}>Payment confirmed!</div>}
      {status === 'failed' && <div style={{ color: 'var(--c-danger)', fontSize: 'var(--fs-section)', fontWeight: 500 }}>Payment failed or timed out.</div>}
    </div>
  );
}

function SplitPanel({ total, onChange }: { total: number; onChange: (parts: { method: string; amount: number }[]) => void }) {
  const [parts, setParts] = useState([{ method: 'cash', amount: total }]);
  const partSum = parts.reduce((s, p) => s + p.amount, 0);
  const isBalanced = Math.abs(partSum - total) < 0.01;

  function updateParts(next: typeof parts) { setParts(next); onChange(next); }
  function removePart(index: number) {
    if (parts.length <= 1) return;
    updateParts(parts.filter((_, i) => i !== index));
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      {parts.map((part, i) => (
        <div key={i} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          <select value={part.method} onChange={e => { const next = [...parts]; next[i] = { ...part, method: e.target.value }; updateParts(next); }} style={{ padding: '6px', borderRadius: 'var(--radius-sm)', background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)', fontSize: 'var(--fs-standard)' }}>
            <option value="cash">Cash</option><option value="card">Card</option><option value="jazzcash">JazzCash</option>
          </select>
          <input type="number" value={part.amount} onChange={e => { const next = [...parts]; next[i] = { ...part, amount: Number(e.target.value) }; updateParts(next); }} style={{ flex: 1, padding: '6px', borderRadius: 'var(--radius-sm)', background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)', fontSize: 'var(--fs-standard)' }} />
          <button onClick={() => removePart(i)} disabled={parts.length <= 1} className="btn-icon">×</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
        <button className="btn btn-secondary" onClick={() => updateParts([...parts, { method: 'cash', amount: 0 }])}>+ Add Method</button>
      </div>
      <div style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)', background: isBalanced ? 'var(--c-success-bg)' : 'var(--c-danger-bg)', color: isBalanced ? 'var(--c-success)' : 'var(--c-danger)', fontWeight: 500, fontSize: 'var(--fs-standard)', marginTop: 'var(--space-3)' }}>
        {isBalanced ? `Balanced: ${fmtPkr(partSum)}` : `Mismatch: ${fmtPkr(partSum)} / ${fmtPkr(total)}`}
      </div>
    </div>
  );
}
