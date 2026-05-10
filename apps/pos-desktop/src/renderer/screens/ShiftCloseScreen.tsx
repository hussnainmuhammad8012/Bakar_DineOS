/**
 * ShiftCloseScreen — POS-005
 *
 * Cash denomination counter at shift close.
 * - Denomination grid: 5000, 1000, 500, 100, 50, 20, 10, 5, 2, 1 PKR
 * - qty × value = subtotal, sum = counted cash
 * - System computes expected from cash_drawer_events + opening_float + cash payments – cash refunds
 * - Variance > threshold → reason required + manager PIN
 */
import React, { useState, useEffect } from 'react';
import { useUIStore } from '../stores/index.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../hooks/useToast.ts';
import { Button } from '@pos/ui-pos';

// Pakistani denominations in descending order
const DENOMINATIONS = [5000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] as const;
const VARIANCE_THRESHOLD = 500; // PKR

interface DenominationCounts {
  [key: number]: number;
}

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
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
    if (requiresManagerApproval && !managerPin.trim()) {
      toast('Manager PIN is required for variance approval', 'warning');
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
    <div
      style={{
        padding: '32px',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--c-bg, #0F1117)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
        }}
      >
        <div>
          <h2
            style={{
              fontSize: 'var(--fs-2xl, 30px)',
              fontWeight: 700,
              color: 'var(--c-text-primary, #F0F2F8)',
              margin: 0,
            }}
          >
            🔒 Close Shift / Business Day
          </h2>
          <p
            style={{
              fontSize: 'var(--fs-sm, 13px)',
              color: 'var(--c-text-muted, #8891AA)',
              margin: '4px 0 0',
            }}
          >
            Count cash denominations and reconcile drawer
          </p>
        </div>
        <Button variant="ghost" onClick={() => setOverlay('main_order')}>
          ← Cancel
        </Button>
      </div>

      {isLoading ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--c-text-muted, #8891AA)',
          }}
        >
          <span style={{ fontSize: 48 }}>⏳</span>
          <span style={{ marginLeft: 16 }}>Loading shift data…</span>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '32px', flex: 1 }}>
          {/* Left: Denominations */}
          <div
            style={{
              flex: 1,
              background: 'var(--c-surface, #1A1D27)',
              border: '1px solid var(--c-border, #2E3347)',
              padding: '24px',
              borderRadius: 'var(--radius-xl, 20px)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3
              style={{
                fontSize: 'var(--fs-lg, 20px)',
                fontWeight: 700,
                color: 'var(--c-text-primary, #F0F2F8)',
                margin: '0 0 20px',
              }}
            >
              💵 Cash Count
            </h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '16px',
                flex: 1,
              }}
            >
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

          {/* Right: Summary */}
          <div
            style={{
              width: '420px',
              background: 'var(--c-surface, #1A1D27)',
              border: '1px solid var(--c-border, #2E3347)',
              padding: '24px',
              borderRadius: 'var(--radius-xl, 20px)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3
              style={{
                fontSize: 'var(--fs-lg, 20px)',
                fontWeight: 700,
                color: 'var(--c-text-primary, #F0F2F8)',
                margin: '0 0 20px',
              }}
            >
              📊 Summary
            </h3>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                marginBottom: '24px',
              }}
            >
              <SummaryRow label="Opening Float" value={fmt(openingFloat)} />
              <SummaryRow
                label="Expected in Drawer"
                value={fmt(expectedTotal)}
                highlight
              />
              <SummaryRow
                label="Actual Counted"
                value={fmt(countedTotal)}
                highlight
              />
              <div
                style={{
                  paddingTop: '16px',
                  borderTop: '2px solid var(--c-border-strong, #3D4360)',
                }}
              >
                <SummaryRow
                  label="Variance"
                  value={fmt(variance)}
                  color={
                    variance === 0
                      ? 'var(--c-status-open, #22C55E)'
                      : Math.abs(variance) > VARIANCE_THRESHOLD
                      ? 'var(--c-status-error, #DC2626)'
                      : 'var(--c-status-busy, #F59E0B)'
                  }
                  large
                />
              </div>
            </div>

            {requiresManagerApproval && (
              <div
                style={{
                  padding: '16px',
                  background: 'var(--c-status-error-bg, rgba(220,38,38,0.12))',
                  border: '1px solid var(--c-status-error, #DC2626)',
                  borderRadius: 'var(--radius-md, 12px)',
                  marginBottom: '16px',
                }}
              >
                <p
                  style={{
                    fontSize: 'var(--fs-sm, 13px)',
                    fontWeight: 600,
                    color: 'var(--c-status-error, #DC2626)',
                    margin: '0 0 12px',
                  }}
                >
                  ⚠ Variance &gt; {fmt(VARIANCE_THRESHOLD)} requires Manager
                  approval
                </p>
                <textarea
                  className="modal-textarea"
                  placeholder="Reason for variance..."
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '60px',
                    marginBottom: '8px',
                    background: 'var(--c-surface-2, #22263A)',
                    border: '1px solid var(--c-border, #2E3347)',
                    borderRadius: 'var(--radius-sm, 8px)',
                    padding: '8px 12px',
                    color: 'var(--c-text-primary, #F0F2F8)',
                    fontSize: 'var(--fs-sm, 13px)',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                  }}
                />
                <input
                  type="password"
                  className="modal-input"
                  placeholder="Manager PIN"
                  value={managerPin}
                  onChange={(e) => setManagerPin(e.target.value)}
                  maxLength={6}
                  style={{
                    width: '100%',
                    marginBottom: 0,
                    background: 'var(--c-surface-2, #22263A)',
                    border: '1px solid var(--c-border, #2E3347)',
                    borderRadius: 'var(--radius-sm, 8px)',
                    padding: '10px 12px',
                    color: 'var(--c-text-primary, #F0F2F8)',
                    fontSize: 'var(--fs-base, 15px)',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            )}

            <div style={{ flex: 1 }} />

            <Button
              variant="primary"
              onClick={handleClose}
              disabled={
                isSubmitting ||
                (requiresManagerApproval &&
                  (!varianceReason.trim() || !managerPin.trim()))
              }
              style={{
                minHeight: 'var(--touch-primary, 72px)',
                fontSize: 'var(--fs-md, 17px)',
                fontWeight: 700,
              }}
            >
              {isSubmitting ? '⏳ Closing…' : '✓ CONFIRM & CLOSE SHIFT'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── DenominationRow ───────────────────────────────────────────────────────────
function DenominationRow({
  denom,
  count,
  onChange,
}: {
  denom: number;
  count: number;
  onChange: (val: string) => void;
}) {
  const subtotal = denom * count;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px',
        background: 'var(--c-surface-2, #22263A)',
        border: '1px solid var(--c-border, #2E3347)',
        borderRadius: 'var(--radius-md, 12px)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span
          style={{
            fontSize: 'var(--fs-lg, 20px)',
            fontWeight: 900,
            color: 'var(--c-action-money, #C49A2A)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {fmt(denom)}
        </span>
        <input
          type="number"
          min="0"
          value={count}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: '80px',
            padding: '6px 10px',
            background: 'var(--c-surface-3, #2A2F45)',
            border: '1px solid var(--c-border-strong, #3D4360)',
            borderRadius: 'var(--radius-sm, 8px)',
            color: 'var(--c-text-primary, #F0F2F8)',
            fontSize: 'var(--fs-base, 15px)',
            fontWeight: 600,
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums',
          }}
        />
      </div>
      <div
        style={{
          fontSize: 'var(--fs-sm, 13px)',
          color: 'var(--c-text-muted, #8891AA)',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        = {fmt(subtotal)}
      </div>
    </div>
  );
}

// ── SummaryRow ────────────────────────────────────────────────────────────────
function SummaryRow({
  label,
  value,
  color,
  highlight,
  large,
}: {
  label: string;
  value: string;
  color?: string;
  highlight?: boolean;
  large?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: highlight ? '8px 0' : '4px 0',
      }}
    >
      <span
        style={{
          fontSize: large ? 'var(--fs-md, 17px)' : 'var(--fs-base, 15px)',
          fontWeight: large ? 700 : 500,
          color: color || 'var(--c-text-secondary, #C5CAD8)',
        }}
      >
        {label}
      </span>
      <strong
        style={{
          fontSize: large ? 'var(--fs-xl, 24px)' : 'var(--fs-md, 17px)',
          fontWeight: 900,
          color: color || 'var(--c-text-primary, #F0F2F8)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </strong>
    </div>
  );
}
