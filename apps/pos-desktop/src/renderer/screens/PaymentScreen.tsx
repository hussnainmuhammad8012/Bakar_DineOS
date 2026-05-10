/**
 * Screen 4 — Payment (Part 7.3)
 * Methods: Cash, Card, JazzCash, Easypaisa, SadaPay, Split, Due Tab
 */
import React, { useState, useCallback } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useUIStore } from '../stores/index.ts';
import { ulid } from '@pos/sync-protocol';

const METHODS = ['cash', 'card', 'jazzcash', 'easypaisa', 'sadapay', 'split', 'due_tab'] as const;
type Method = typeof METHODS[number];

const METHOD_LABELS: Record<Method, string> = {
  cash: '💵 Cash', card: '💳 Card', jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa', sadapay: 'SadaPay', split: '⚡ Split', due_tab: '📋 Due Tab',
};

const CASH_DENOMS = [50, 100, 500, 1000];

export default function PaymentScreen() {
  const { order, clear } = useActiveOrderStore();
  const { setOverlay } = useUIStore();
  const [method, setMethod] = useState<Method>('cash');
  const [tendered, setTendered] = useState(order.total);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [walletQr, setWalletQr] = useState('');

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
        // Poll for verification is handled in WalletPanel
        return;
      }

      await window.pos.invoke('pos:payment:tender', {
        order_id: order.id,
        method,
        amount: method === 'cash' ? tendered : order.total,
      });

      clear();
      setOverlay('main_order');
    } catch (err: any) {
      setError(err.message ?? 'Payment failed');
    } finally {
      setIsProcessing(false);
    }
  }, [order, method, tendered]);

  return (
    <div className="payment-screen">
      {/* Order summary */}
      <div className="payment-summary">
        <h2>Payment</h2>
        <div className="summary-line"><span>Subtotal</span><span>PKR {order.subtotal.toFixed(2)}</span></div>
        <div className="summary-line grand"><span>Total Due</span><span>PKR {order.total.toFixed(2)}</span></div>
      </div>

      {/* Method selector */}
      <div className="method-grid">
        {METHODS.map(m => (
          <button
            key={m}
            className={`method-btn ${method === m ? 'selected' : ''}`}
            onClick={() => setMethod(m)}
          >{METHOD_LABELS[m]}</button>
        ))}
      </div>

      {/* Method-specific panel */}
      <div className="method-panel">
        {method === 'cash' && (
          <CashPanel
            total={order.total}
            tendered={tendered}
            changeDue={changeDue}
            onTenderChange={setTendered}
          />
        )}
        {method === 'card' && <CardPanel />}
        {['jazzcash', 'easypaisa', 'sadapay'].includes(method) && walletQr && (
          <WalletPanel qrUrl={walletQr} orderId={order.id!} onSuccess={() => { clear(); setOverlay('main_order'); }} />
        )}
        {method === 'split' && <SplitPanel total={order.total} />}
      </div>

      {error && <div className="payment-error">{error}</div>}

      <div className="payment-actions">
        <button className="btn btn-ghost" onClick={() => setOverlay('main_order')}>← Back</button>
        <button
          className="btn btn-success confirm-pay-btn"
          onClick={handleConfirm}
          disabled={isProcessing || (method === 'cash' && tendered < order.total)}
        >
          {isProcessing ? 'Processing…' : 'Confirm Payment'}
        </button>
      </div>
    </div>
  );
}

function CashPanel({ total, tendered, changeDue, onTenderChange }: {
  total: number; tendered: number; changeDue: number; onTenderChange: (v: number) => void;
}) {
  return (
    <div className="cash-panel">
      <div className="cash-row">
        <label>Tendered</label>
        <input
          type="number"
          value={tendered}
          onChange={e => onTenderChange(Number(e.target.value))}
          className="cash-input"
          min={total}
        />
      </div>
      <div className="denom-buttons">
        {CASH_DENOMS.map(d => (
          <button key={d} className="denom-btn" onClick={() => onTenderChange(d)}>
            PKR {d}
          </button>
        ))}
        <button className="denom-btn exact" onClick={() => onTenderChange(total)}>Exact</button>
      </div>
      <div className="change-display">
        <span>Change Due</span>
        <span className="change-amount">PKR {changeDue.toFixed(2)}</span>
      </div>
    </div>
  );
}

function CardPanel() {
  return (
    <div className="card-panel">
      <div className="form-field">
        <label>Approval Code</label>
        <input type="text" placeholder="e.g. 123456" className="form-input" />
      </div>
      <div className="form-field">
        <label>Card Last-4</label>
        <input type="text" maxLength={4} placeholder="XXXX" className="form-input" />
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
      if (tries >= 60) { setStatus('failed'); clearInterval(poll); } // 90s timeout
    }, 1500);
    return () => clearInterval(poll);
  }, []);

  return (
    <div className="wallet-panel">
      {status === 'pending' && (
        <>
          <img src={qrUrl} alt="Payment QR" className="qr-code" />
          <p className="wallet-hint">Scan QR to pay. Waiting for confirmation…</p>
        </>
      )}
      {status === 'success' && <div className="wallet-success">✅ Payment confirmed!</div>}
      {status === 'failed' && <div className="wallet-failed">❌ Payment timed out or failed.</div>}
    </div>
  );
}

function SplitPanel({ total }: { total: number }) {
  const [parts, setParts] = useState([{ method: 'cash', amount: total }]);
  const partSum = parts.reduce((s, p) => s + p.amount, 0);
  return (
    <div className="split-panel">
      {parts.map((part, i) => (
        <div key={i} className="split-row">
          <select className="split-method" value={part.method} onChange={e => {
            const next = [...parts]; next[i] = { ...part, method: e.target.value }; setParts(next);
          }}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="jazzcash">JazzCash</option>
          </select>
          <input type="number" className="split-amount" value={part.amount} onChange={e => {
            const next = [...parts]; next[i] = { ...part, amount: Number(e.target.value) }; setParts(next);
          }} />
        </div>
      ))}
      <button className="btn btn-ghost add-split" onClick={() => setParts([...parts, { method: 'cash', amount: 0 }])}>
        + Add Method
      </button>
      <div className={`split-balance ${partSum !== total ? 'mismatch' : 'ok'}`}>
        Total: PKR {partSum.toFixed(2)} / PKR {total.toFixed(2)}
      </div>
    </div>
  );
}
