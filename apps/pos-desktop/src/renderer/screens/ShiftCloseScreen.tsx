import React, { useState, useEffect } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../hooks/useToast.ts';
import { Lock, ArrowLeft, RefreshCw, Banknote, ShieldAlert, CheckCircle2 } from 'lucide-react';

// Pakistani denominations in descending order
const DENOMINATIONS = [5000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] as const;
const VARIANCE_THRESHOLD = 500; // PKR

interface DenominationCounts {
  [key: number]: number;
}

function fmt(n: number) {
  return `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
}

export default function ShiftCloseScreen() {
  const { setOverlay } = useUIStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [counts, setCounts] = useState<DenominationCounts>(() =>
    Object.fromEntries(DENOMINATIONS.map((d) => [d, 0]))
  );
  const [expectedTotal, setExpectedTotal] = useState(0);
  const [openingFloat, setOpeningFloat] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [varianceReason, setVarianceReason] = useState('');
  const [managerPin, setManagerPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const countedTotal = DENOMINATIONS.reduce(
    (sum, denom) => sum + denom * (counts[denom] || 0),
    0
  );
  const variance = countedTotal - expectedTotal;
  const requiresManagerApproval = Math.abs(variance) > VARIANCE_THRESHOLD;

  // Fetch expected cash from IPC
  useEffect(() => {
    async function fetchExpected() {
      setIsLoading(true);
      try {
        const result = await window.pos.invoke('pos:shift:get_expected_cash', {
          business_day_id: 'day-1', // TODO: get from business day store
        }) as any;
        setExpectedTotal(result.expected_total || 0);
        setOpeningFloat(result.opening_float || 0);
      } catch (err: any) {
        toast(`Failed to load expected cash: ${err.message}`, 'error');
        setExpectedTotal(0);
      } finally {
        setIsLoading(false);
      }
    }
    fetchExpected();
  }, []);

  function handleCountChange(denom: number, value: string) {
    const num = parseInt(value, 10);
    if (isNaN(num) || num < 0) return;
    setCounts((prev) => ({ ...prev, [denom]: num }));
  }

  async function handleClose() {
    // Validation
    if (requiresManagerApproval && !varianceReason.trim()) {
      toast('Variance reason is required', 'warning');
      return;
    }
    if (requiresManagerApproval && (managerPin.length !== 4 || !/^[0-9]+$/.test(managerPin))) {
      toast('Manager PIN must be exactly 4 digits', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await window.pos.invoke('pos:business_day:close', {
        business_day_id: 'day-1', // TODO: get from business day store
        denominations: Object.fromEntries(
          DENOMINATIONS.map((d) => [`d${d}`, counts[d] || 0])
        ) as any,
        counted_total: countedTotal,
        expected_total: expectedTotal,
        variance,
        variance_reason: requiresManagerApproval ? varianceReason : null,
        manager_pin: requiresManagerApproval ? managerPin : null,
        closed_by: user?.id || null,
      });
      toast('Shift closed successfully', 'success');
      setOverlay('login');
    } catch (err: any) {
      toast(`Failed to close shift: ${err.message}`, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="app-root" style={{ background: 'var(--c-bg)' }}>
      {/* Header */}
      <div className="header-bar" style={{ padding: '0 var(--space-4)', display: 'flex', alignItems: 'center' }}>
        <div className="header-brand" style={{ marginRight: 'var(--space-4)' }}>
          <Lock size={20} className="text-secondary" />
          Close Shift / Business Day
        </div>

        <div style={{ flex: 1, color: 'var(--c-text-muted)', fontSize: 'var(--fs-secondary)' }}>
          Count cash denominations and reconcile drawer
        </div>

        <button className="btn btn-ghost" onClick={() => setOverlay('main_order')}>
          <ArrowLeft size={16} style={{ marginRight: 'var(--space-1)' }} />
          Cancel
        </button>
      </div>

      {isLoading ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--c-text-muted)' }}>
          <RefreshCw size={32} className="spin" style={{ marginBottom: 'var(--space-3)' }} />
          <span>Loading shift data...</span>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 'var(--space-5)', padding: 'var(--space-5)', flex: 1, overflow: 'hidden' }}>
          {/* Left: Denominations */}
          <div style={{
            flex: 1, background: 'var(--c-surface)', border: '1px solid var(--c-border)',
            borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden'
          }}>
            <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--c-border)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Banknote size={16} className="text-secondary" />
              <h3 style={{ fontSize: 'var(--fs-section)', fontWeight: 600, margin: 0 }}>Cash Count</h3>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-4)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-3)' }}>
                {DENOMINATIONS.map((denom) => (
                  <DenominationRow
                    key={denom}
                    denom={denom}
                    count={counts[denom] || 0}
                    onChange={(val) => handleCountChange(denom, val)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right: Summary */}
          <div style={{
            width: '400px', background: 'var(--c-surface)', border: '1px solid var(--c-border)',
            borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', padding: 'var(--space-4)'
          }}>
            <h3 style={{ fontSize: 'var(--fs-section)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>Summary</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-5)' }}>
              <SummaryRow label="Opening Float" value={fmt(openingFloat)} />
              <SummaryRow label="Expected in Drawer" value={fmt(expectedTotal)} highlight />
              <SummaryRow label="Actual Counted" value={fmt(countedTotal)} highlight />
              
              <div style={{ paddingTop: 'var(--space-3)', borderTop: '1px solid var(--c-border)', marginTop: 'var(--space-2)' }}>
                <SummaryRow
                  label="Variance"
                  value={fmt(variance)}
                  color={variance === 0 ? 'var(--c-success)' : Math.abs(variance) > VARIANCE_THRESHOLD ? 'var(--c-danger)' : 'var(--c-warning)'}
                  large
                />
              </div>
            </div>

            {requiresManagerApproval && (
              <div style={{
                padding: 'var(--space-3)', background: 'var(--c-danger-bg)', border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--c-danger)', fontWeight: 600, fontSize: 'var(--fs-standard)', marginBottom: 'var(--space-3)' }}>
                  <ShieldAlert size={16} />
                  Variance &gt; {fmt(VARIANCE_THRESHOLD)} requires Manager
                </div>
                
                <textarea
                  placeholder="Reason for variance..."
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  style={{
                    width: '100%', minHeight: '60px', marginBottom: 'var(--space-2)',
                    background: 'var(--c-surface)', border: '1px solid var(--c-border)',
                    borderRadius: 'var(--radius-sm)', padding: '8px 12px',
                    color: 'var(--c-text-primary)', outline: 'none', resize: 'vertical'
                  }}
                />
                
                <input
                  type="password"
                  placeholder="Manager PIN (4 digits)"
                  value={managerPin}
                  onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  maxLength={4}
                  inputMode="numeric"
                  style={{
                    width: '100%', background: 'var(--c-surface)', border: '1px solid var(--c-border)',
                    borderRadius: 'var(--radius-sm)', padding: '10px 12px',
                    color: 'var(--c-text-primary)', outline: 'none', letterSpacing: managerPin ? '0.3em' : 'normal'
                  }}
                />
              </div>
            )}

            <div style={{ flex: 1 }} />

            <button
              className="btn btn-primary"
              onClick={handleClose}
              disabled={isSubmitting || (requiresManagerApproval && (!varianceReason.trim() || managerPin.length !== 4 || !/^[0-9]+$/.test(managerPin)))}
              style={{ height: '48px', fontSize: 'var(--fs-section)' }}
            >
              {isSubmitting ? (
                <><RefreshCw size={18} className="spin" /> Closing...</>
              ) : (
                <><CheckCircle2 size={18} /> CONFIRM & CLOSE SHIFT</>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function DenominationRow({ denom, count, onChange }: { denom: number; count: number; onChange: (val: string) => void }) {
  const subtotal = denom * count;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 'var(--space-2)',
      padding: 'var(--space-3)', background: 'var(--c-surface-2)',
      border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--fs-page)', fontWeight: 700, color: 'var(--c-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
          {fmt(denom)}
        </span>
        <input
          type="number" min="0" value={count}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: '80px', padding: '6px 10px', background: 'var(--c-surface)',
            border: '1px solid var(--c-border)', borderRadius: 'var(--radius-sm)',
            color: 'var(--c-text-primary)', fontWeight: 600, textAlign: 'right', outline: 'none'
          }}
        />
      </div>
      <div style={{ fontSize: 'var(--fs-secondary)', color: 'var(--c-text-muted)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        = {fmt(subtotal)}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, color, highlight, large }: { label: string; value: string; color?: string; highlight?: boolean; large?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: highlight ? '4px 0' : 0 }}>
      <span style={{
        fontSize: large ? 'var(--fs-section)' : 'var(--fs-standard)',
        fontWeight: large ? 600 : 500,
        color: color || 'var(--c-text-secondary)'
      }}>
        {label}
      </span>
      <strong style={{
        fontSize: large ? 'var(--fs-large)' : 'var(--fs-section)',
        fontWeight: large ? 700 : 600,
        color: color || 'var(--c-text-primary)',
        fontVariantNumeric: 'tabular-nums'
      }}>
        {value}
      </strong>
    </div>
  );
}
