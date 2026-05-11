/**
 * Screen 4 — Payment (Part 7.3)
 * Methods: Cash, Card, JazzCash, Easypaisa, SadaPay, Split, Due Tab
 */
import React, { useState, useCallback } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';
import { useUIStore } from '../stores/index.ts';
import { ulid } from '@pos/sync-protocol';
import ReceiptPrint from '../components/ReceiptPrint.tsx';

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
        // Poll for verification is handled in WalletPanel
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
        {method === 'split' && <SplitPanel total={order.total} onChange={setSplitParts} />}
      </div>

      {error && <div className="payment-error">{error}</div>}

      <div className="payment-actions">
        <button className="btn btn-ghost" onClick={() => setOverlay('main_order')}>← Back</button>
        <button
          className="btn btn-success confirm-pay-btn"
          onClick={handleConfirm}
          disabled={isProcessing || (method === 'cash' && tendered < order.total) || (method === 'split' && Math.abs(splitParts.reduce((s, p) => s + p.amount, 0) - order.total) > 0.01)}
        >
          {isProcessing ? 'Processing…' : 'Confirm Payment'}
        </button>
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
              modifiers: it.modifiers?.map((m: any) => m.name),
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

function SplitPanel({ total, onChange }: { total: number; onChange: (parts: { method: string; amount: number }[]) => void }) {
  const [parts, setParts] = useState([{ method: 'cash', amount: total }]);
  const partSum = parts.reduce((s, p) => s + p.amount, 0);
  const isBalanced = Math.abs(partSum - total) < 0.01;

  function updateParts(next: typeof parts) {
    setParts(next);
    onChange(next);
  }

  function removePart(index: number) {
    if (parts.length <= 1) return;
    const next = parts.filter((_, i) => i !== index);
    updateParts(next);
  }

  return (
    <div className="split-panel">
      {parts.map((part, i) => (
        <div key={i} className="split-row" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <select
            className="split-method"
            value={part.method}
            onChange={e => {
              const next = [...parts]; next[i] = { ...part, method: e.target.value }; updateParts(next);
            }}
            style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)' }}
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="jazzcash">JazzCash</option>
            <option value="easypaisa">Easypaisa</option>
            <option value="sadapay">SadaPay</option>
          </select>
          <input
            type="number"
            className="split-amount"
            min={0}
            step={0.01}
            value={part.amount}
            onChange={e => {
              const next = [...parts]; next[i] = { ...part, amount: Number(e.target.value) }; updateParts(next);
            }}
            style={{ flex: 1, padding: '8px 10px', borderRadius: 8, background: 'var(--c-surface-2)', color: 'var(--c-text-primary)', border: '1px solid var(--c-border)', fontVariantNumeric: 'tabular-nums' }}
          />
          <button
            type="button"
            onClick={() => removePart(i)}
            disabled={parts.length <= 1}
            style={{ background: 'none', border: 'none', color: 'var(--c-status-error)', cursor: parts.length <= 1 ? 'not-allowed' : 'pointer', fontSize: 18, opacity: parts.length <= 1 ? 0.3 : 1 }}
          >
            ×
          </button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button
          type="button"
          className="btn btn-ghost add-split"
          onClick={() => updateParts([...parts, { method: 'cash', amount: 0 }])}
          style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-secondary)', cursor: 'pointer', fontWeight: 600 }}
        >
          + Add Method
        </button>
        <button
          type="button"
          onClick={() => updateParts([{ method: 'cash', amount: total }])}
          style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-secondary)', cursor: 'pointer', fontWeight: 600 }}
        >
          Reset
        </button>
      </div>
      <div
        className={`split-balance ${!isBalanced ? 'mismatch' : 'ok'}`}
        style={{
          marginTop: 12,
          padding: '10px 12px',
          borderRadius: 8,
          fontWeight: 700,
          fontSize: 'var(--fs-sm)',
          background: isBalanced ? 'rgba(34,197,94,0.1)' : 'rgba(220,38,38,0.1)',
          color: isBalanced ? 'var(--c-status-open)' : 'var(--c-status-error)',
          border: `1px solid ${isBalanced ? 'rgba(34,197,94,0.3)' : 'rgba(220,38,38,0.3)'}`,
        }}
      >
        {isBalanced
          ? `✓ Balanced: ${fmtPkr(partSum)}`
          : `⚠ Mismatch: ${fmtPkr(partSum)} / ${fmtPkr(total)} (${partSum > total ? '+' : ''}${fmtPkr(partSum - total)})`}
      </div>
    </div>
  );
}

function fmtPkr(n: number) {
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
