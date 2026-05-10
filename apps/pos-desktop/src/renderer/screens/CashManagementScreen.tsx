/**
 * CashManagementScreen — TRANSFORMATION_PLAN Phase 5
 *
 * POS desktop UI for cash operations:
 *   - Pay-In, Pay-Out, Float Drop, No-Sale, Blind Cash Close
 * Follows DESIGN_GUIDE.md tokens and light/dark theming.
 */
import React, { useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useToast } from "../hooks/useToast.ts";
import { Button, Modal } from "@pos/ui-pos";

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
}

type CashAction = "pay_in" | "pay_out" | "float_drop" | "no_sale" | "close";

interface CashFormState {
  amount_pkr: string;
  reason: string;
  witnessed_by: string;
  counted_cash_pkr: string;
  variance_reason: string;
  override_token: string;
}

export default function CashManagementScreen() {
  const { setOverlay } = useUIStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [activeAction, setActiveAction] = useState<CashAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState<CashFormState>({
    amount_pkr: "",
    reason: "",
    witnessed_by: "",
    counted_cash_pkr: "",
    variance_reason: "",
    override_token: "",
  });

  const resetForm = () => {
    setForm({
      amount_pkr: "",
      reason: "",
      witnessed_by: "",
      counted_cash_pkr: "",
      variance_reason: "",
      override_token: "",
    });
    setActiveAction(null);
  };

  async function handleSubmit() {
    setIsSubmitting(true);
    try {
      const basePayload = {
        register_id: user?.current_register_id ?? "",
        session_id: user?.current_session_id ?? "",
      };

      let res: any;
      switch (activeAction) {
        case "pay_in":
          res = await window.pos.invoke("pos:cash:pay_in", {
            ...basePayload,
            amount_pkr: Number(form.amount_pkr),
            reason: form.reason,
          });
          break;
        case "pay_out": {
          const payOutPayload: any = {
            ...basePayload,
            amount_pkr: Number(form.amount_pkr),
            reason: form.reason,
          };
          if (form.override_token) payOutPayload.override_token = form.override_token;
          res = await window.pos.invoke("pos:cash:pay_out", payOutPayload);
          break;
        }
        case "float_drop":
          res = await window.pos.invoke("pos:cash:float_drop", {
            ...basePayload,
            amount_pkr: Number(form.amount_pkr),
            reason: form.reason,
            witnessed_by: form.witnessed_by,
          });
          break;
        case "no_sale": {
          const noSalePayload: any = { ...basePayload };
          if (form.reason) noSalePayload.reason = form.reason;
          res = await window.pos.invoke("pos:cash:no_sale", noSalePayload);
          break;
        }
        case "close": {
          const closePayload: any = {
            ...basePayload,
            counted_cash_pkr: Number(form.counted_cash_pkr),
          };
          if (form.variance_reason) closePayload.variance_reason = form.variance_reason;
          res = await window.pos.invoke("pos:cash:close", closePayload);
          break;
        }
        default:
          return;
      }

      if (res?.success) {
        toast(`${activeAction?.replace("_", "-")} recorded successfully`, "success");
        resetForm();
      } else {
        toast(res?.error?.message || "Operation failed", "error");
      }
    } catch (err: any) {
      toast(err.message || "Network error", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  const actionCards: { key: CashAction; label: string; desc: string; color: string }[] = [
    { key: "pay_in", label: "Pay-In", desc: "Add cash to drawer", color: "var(--color-success, #22c55e)" },
    { key: "pay_out", label: "Pay-Out", desc: "Remove cash from drawer", color: "var(--color-danger, #ef4444)" },
    { key: "float_drop", label: "Float Drop", desc: "Remove excess cash (two-person)", color: "var(--color-warning, #f59e0b)" },
    { key: "no_sale", label: "No-Sale", desc: "Open drawer without sale", color: "var(--color-text-muted, #8891aa)" },
    { key: "close", label: "Blind Close", desc: "Count cash & compute variance", color: "var(--color-primary, #4f6ef7)" },
  ];

  return (
    <div className="cash-mgmt-screen" style={{ display: "flex", flexDirection: "column", height: "100vh", background: "var(--color-bg, #0f1117)" }}>
      {/* Header */}
      <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--color-border, #2e3347)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text, #f0f2f8)" }}>Cash Management</h1>
        <Button variant="ghost" onClick={() => setOverlay("cashier_counter")}>Back to POS</Button>
      </div>

      {/* Action Grid */}
      {!activeAction && (
        <div style={{ flex: 1, padding: 24, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, overflowY: "auto" }}>
          {actionCards.map((card) => (
            <button
              key={card.key}
              onClick={() => setActiveAction(card.key)}
              style={{
                background: "var(--color-surface, #1a1d27)",
                border: `2px solid ${card.color}`,
                borderRadius: 12,
                padding: 24,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                cursor: "pointer",
                color: "var(--color-text, #f0f2f8)",
                fontFamily: "var(--font, 'Inter', sans-serif)",
              }}
            >
              <span style={{ fontSize: 28, fontWeight: 800, color: card.color }}>{card.label}</span>
              <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>{card.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* Active Form */}
      {activeAction && (
        <div style={{ flex: 1, padding: 24, display: "flex", flexDirection: "column", gap: 16, overflowY: "auto", maxWidth: 560, margin: "0 auto", width: "100%" }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--color-text, #f0f2f8)" }}>
            {actionCards.find((c) => c.key === activeAction)?.label}
          </h2>

          {(activeAction === "pay_in" || activeAction === "pay_out" || activeAction === "float_drop") && (
            <>
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Amount (PKR)</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.amount_pkr}
                  onChange={(e) => setForm((f) => ({ ...f, amount_pkr: e.target.value }))}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border, #2e3347)",
                    background: "var(--color-surface, #1a1d27)",
                    color: "var(--color-text, #f0f2f8)",
                    fontSize: 16,
                  }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Reason</span>
                <input
                  type="text"
                  value={form.reason}
                  onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border, #2e3347)",
                    background: "var(--color-surface, #1a1d27)",
                    color: "var(--color-text, #f0f2f8)",
                    fontSize: 16,
                  }}
                />
              </label>
            </>
          )}

          {activeAction === "float_drop" && (
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Witnessed By (User ID)</span>
              <input
                type="text"
                value={form.witnessed_by}
                onChange={(e) => setForm((f) => ({ ...f, witnessed_by: e.target.value }))}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border, #2e3347)",
                  background: "var(--color-surface, #1a1d27)",
                  color: "var(--color-text, #f0f2f8)",
                  fontSize: 16,
                }}
              />
            </label>
          )}

          {activeAction === "pay_out" && (
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Manager Override Token</span>
              <input
                type="text"
                value={form.override_token}
                onChange={(e) => setForm((f) => ({ ...f, override_token: e.target.value }))}
                placeholder="Required for pay-out"
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border, #2e3347)",
                  background: "var(--color-surface, #1a1d27)",
                  color: "var(--color-text, #f0f2f8)",
                  fontSize: 16,
                }}
              />
            </label>
          )}

          {activeAction === "no_sale" && (
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Reason (optional)</span>
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border, #2e3347)",
                  background: "var(--color-surface, #1a1d27)",
                  color: "var(--color-text, #f0f2f8)",
                  fontSize: 16,
                }}
              />
            </label>
          )}

          {activeAction === "close" && (
            <>
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Counted Cash (PKR)</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.counted_cash_pkr}
                  onChange={(e) => setForm((f) => ({ ...f, counted_cash_pkr: e.target.value }))}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border, #2e3347)",
                    background: "var(--color-surface, #1a1d27)",
                    color: "var(--color-text, #f0f2f8)",
                    fontSize: 16,
                  }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Variance Reason (if any)</span>
                <input
                  type="text"
                  value={form.variance_reason}
                  onChange={(e) => setForm((f) => ({ ...f, variance_reason: e.target.value }))}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border, #2e3347)",
                    background: "var(--color-surface, #1a1d27)",
                    color: "var(--color-text, #f0f2f8)",
                    fontSize: 16,
                  }}
                />
              </label>
            </>
          )}

          <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
            <Button variant="ghost" onClick={resetForm} disabled={isSubmitting}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? "Processing…" : "Confirm"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
