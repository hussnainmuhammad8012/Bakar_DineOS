import React, { useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useToast } from "../hooks/useToast.ts";
import { ArrowLeft, TrendingUp, TrendingDown, DollarSign, BookOpen, Lock } from "lucide-react";

function fmt(n: number) {
  return `Rs. ${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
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

const ACTION_CARDS: {
  key: CashAction;
  label: string;
  desc: string;
  icon: React.ReactNode;
  colorVar: string;
  bgVar: string;
}[] = [
  { key: "pay_in",      label: "Pay-In",      desc: "Add cash to drawer",               icon: <TrendingUp size={20} />,   colorVar: "var(--c-success)",  bgVar: "var(--c-success-bg)" },
  { key: "pay_out",     label: "Pay-Out",     desc: "Remove cash from drawer",          icon: <TrendingDown size={20} />, colorVar: "var(--c-danger)",   bgVar: "var(--c-danger-bg)"  },
  { key: "float_drop",  label: "Float Drop",  desc: "Remove excess cash (two-person)",  icon: <DollarSign size={20} />,   colorVar: "var(--c-warning)",  bgVar: "var(--c-warning-bg)" },
  { key: "no_sale",     label: "No-Sale",     desc: "Open drawer without a sale",       icon: <BookOpen size={20} />,     colorVar: "var(--c-text-muted)", bgVar: "var(--c-surface-2)"  },
  { key: "close",       label: "Blind Close", desc: "Count cash & compute variance",    icon: <Lock size={20} />,         colorVar: "var(--c-primary)",  bgVar: "var(--c-info-bg)"    },
];

const FIELD_STYLE: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  borderRadius: "var(--radius-md)",
  border: "1px solid var(--c-border)",
  background: "var(--c-surface-2)",
  color: "var(--c-text-primary)",
  fontSize: "var(--fs-standard)",
  outline: "none",
};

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

  function patch<K extends keyof CashFormState>(key: K, val: string) {
    setForm(f => ({ ...f, [key]: val }));
  }

  const resetForm = () => {
    setForm({ amount_pkr: "", reason: "", witnessed_by: "", counted_cash_pkr: "", variance_reason: "", override_token: "" });
    setActiveAction(null);
  };

  async function handleSubmit() {
    setIsSubmitting(true);
    try {
      const basePayload = {
        register_id: (user as any)?.current_register_id ?? "",
        session_id:  (user as any)?.current_session_id  ?? "",
      };

      let res: any;
      switch (activeAction) {
        case "pay_in":
          res = await window.pos.invoke("pos:cash:pay_in", { ...basePayload, amount_pkr: Number(form.amount_pkr), reason: form.reason });
          break;
        case "pay_out": {
          const p: any = { ...basePayload, amount_pkr: Number(form.amount_pkr), reason: form.reason };
          if (form.override_token) p.override_token = form.override_token;
          res = await window.pos.invoke("pos:cash:pay_out", p);
          break;
        }
        case "float_drop":
          res = await window.pos.invoke("pos:cash:float_drop", { ...basePayload, amount_pkr: Number(form.amount_pkr), reason: form.reason, witnessed_by: form.witnessed_by });
          break;
        case "no_sale": {
          const p: any = { ...basePayload };
          if (form.reason) p.reason = form.reason;
          res = await window.pos.invoke("pos:cash:no_sale", p);
          break;
        }
        case "close": {
          const p: any = { ...basePayload, counted_cash_pkr: Number(form.counted_cash_pkr) };
          if (form.variance_reason) p.variance_reason = form.variance_reason;
          res = await window.pos.invoke("pos:cash:close", p);
          break;
        }
        default: return;
      }

      if (res?.success) {
        toast(`${activeAction?.replace("_", "-")} recorded`, "success");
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

  const activeCard = ACTION_CARDS.find(c => c.key === activeAction);

  return (
    <div className="app-root">
      {/* Header */}
      <header className="header-bar">
        <div className="header-brand">
          <DollarSign size={16} />
          <span>Cash Management</span>
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost" onClick={() => setOverlay("cashier_counter" as any)}>
            <ArrowLeft size={14} /> Back to POS
          </button>
        </div>
      </header>

      <div style={{ flex: 1, overflowY: "auto", padding: "var(--space-5)" }}>
        {/* Action grid */}
        {!activeAction && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "var(--space-3)", maxWidth: 920, margin: "0 auto" }}>
            {ACTION_CARDS.map(card => (
              <button
                key={card.key}
                onClick={() => setActiveAction(card.key)}
                style={{
                  background: card.bgVar,
                  border: `1px solid ${card.colorVar}`,
                  borderRadius: "var(--radius-lg)",
                  padding: "var(--space-4)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "var(--space-2)",
                  cursor: "pointer",
                  color: card.colorVar,
                  transition: "all var(--motion-fast)",
                }}
                onMouseEnter={e => (e.currentTarget.style.opacity = "0.85")}
                onMouseLeave={e => (e.currentTarget.style.opacity = "1")}
              >
                {card.icon}
                <span style={{ fontSize: "var(--fs-standard)", fontWeight: 600 }}>{card.label}</span>
                <span style={{ fontSize: "var(--fs-label)", color: "var(--c-text-muted)", textAlign: "center" }}>{card.desc}</span>
              </button>
            ))}
          </div>
        )}

        {/* Active form */}
        {activeAction && activeCard && (
          <div style={{ maxWidth: 480, margin: "0 auto", background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", overflow: "hidden" }}>
            {/* Form header */}
            <div style={{ padding: "var(--space-3) var(--space-4)", background: activeCard.bgVar, borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <span style={{ color: activeCard.colorVar }}>{activeCard.icon}</span>
              <h2 style={{ fontSize: "var(--fs-section)", color: activeCard.colorVar, fontWeight: 600 }}>{activeCard.label}</h2>
              <span style={{ marginLeft: "auto", fontSize: "var(--fs-label)", color: "var(--c-text-muted)" }}>{activeCard.desc}</span>
            </div>

            <div style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              {/* Amount field */}
              {(activeAction === "pay_in" || activeAction === "pay_out" || activeAction === "float_drop") && (
                <>
                  <Field label="Amount (PKR)">
                    <input type="number" min={0} step={0.01} value={form.amount_pkr} onChange={e => patch("amount_pkr", e.target.value)} style={FIELD_STYLE} autoFocus />
                  </Field>
                  <Field label="Reason">
                    <input type="text" value={form.reason} onChange={e => patch("reason", e.target.value)} style={FIELD_STYLE} />
                  </Field>
                </>
              )}

              {activeAction === "float_drop" && (
                <Field label="Witnessed By (User ID)">
                  <input type="text" value={form.witnessed_by} onChange={e => patch("witnessed_by", e.target.value)} style={FIELD_STYLE} />
                </Field>
              )}

              {activeAction === "pay_out" && (
                <Field label="Manager Override Token">
                  <input type="password" value={form.override_token} onChange={e => patch("override_token", e.target.value)} placeholder="Required for pay-out" style={FIELD_STYLE} />
                </Field>
              )}

              {activeAction === "no_sale" && (
                <Field label="Reason (optional)">
                  <input type="text" value={form.reason} onChange={e => patch("reason", e.target.value)} style={FIELD_STYLE} autoFocus />
                </Field>
              )}

              {activeAction === "close" && (
                <>
                  <Field label="Counted Cash (PKR)">
                    <input type="number" min={0} step={0.01} value={form.counted_cash_pkr} onChange={e => patch("counted_cash_pkr", e.target.value)} style={FIELD_STYLE} autoFocus />
                  </Field>
                  <Field label="Variance Reason (if any)">
                    <input type="text" value={form.variance_reason} onChange={e => patch("variance_reason", e.target.value)} style={FIELD_STYLE} />
                  </Field>
                </>
              )}

              <div style={{ display: "flex", gap: "var(--space-3)", paddingTop: "var(--space-2)" }}>
                <button className="btn btn-secondary" onClick={resetForm} disabled={isSubmitting} style={{ flex: 1 }}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  style={{ flex: 2, height: 36, background: activeCard.colorVar, borderColor: activeCard.colorVar }}
                >
                  {isSubmitting ? "Processing…" : `Confirm ${activeCard.label}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="footer-bar">
        <span>Cash Management</span>
        <span>Cashier: {(user as any)?.display_name ?? (user as any)?.full_name ?? "—"}</span>
      </footer>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
      <label className="text-label">{label}</label>
      {children}
    </div>
  );
}
