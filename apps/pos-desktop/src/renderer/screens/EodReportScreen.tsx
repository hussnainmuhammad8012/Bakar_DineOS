import React, { useState, useEffect } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useToast } from "../hooks/useToast.ts";
import { FileText, ArrowLeft, RefreshCw, FilePlus, AlertCircle, CheckCircle2, RotateCcw } from "lucide-react";

function fmt(n: number) {
  return `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
}

interface ZReportData {
  id: string;
  status: "generated" | "signed_off";
  total_sales: number;
  total_refunds: number;
  total_voids: number;
  total_cancels: number;
  cash_expected: number;
  cash_actual: number;
  variance: number;
  generated_at: string;
  signed_off_at?: string;
}

export default function EodReportScreen() {
  const { setOverlay } = useUIStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [reports, setReports] = useState<ZReportData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [selectedDayId, setSelectedDayId] = useState("");
  const isOwner = user?.role_keys?.includes("owner");

  async function loadReports() {
    setIsLoading(true);
    try {
      const res = await window.pos.invoke("pos:eod:list_reports", undefined as any);
      setReports((res as any)?.data ?? []);
    } catch (err: any) {
      toast(err.message || "Failed to load reports", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function handleGenerate() {
    setIsGenerating(true);
    try {
      const genPayload: any = { outlet_id: user?.current_outlet_id ?? "" };
      if (selectedDayId) genPayload.business_day_id = selectedDayId;
      const res = await window.pos.invoke("pos:eod:generate", genPayload);
      if ((res as any)?.success) {
        toast("Z-Report generated successfully", "success");
        loadReports();
      } else {
        toast((res as any)?.error?.message || "Generation failed", "error");
      }
    } catch (err: any) {
      toast(err.message || "Network error", "error");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSignOff(reportId: string) {
    try {
      const res = await window.pos.invoke("pos:eod:sign_off", { z_report_id: reportId });
      if ((res as any)?.success) {
        toast("Z-Report signed off", "success");
        loadReports();
      } else {
        toast((res as any)?.error?.message || "Sign-off failed", "error");
      }
    } catch (err: any) {
      toast(err.message || "Network error", "error");
    }
  }

  async function handleReopen() {
    if (!selectedDayId || !reopenReason.trim()) {
      toast("Business day and reason are required", "warning");
      return;
    }
    try {
      const res = await window.pos.invoke("pos:eod:reopen", {
        business_day_id: selectedDayId,
        reason: reopenReason,
      });
      if ((res as any)?.success) {
        toast("Business day reopened", "success");
        setReopenReason("");
        loadReports();
      } else {
        toast((res as any)?.error?.message || "Reopen failed", "error");
      }
    } catch (err: any) {
      toast(err.message || "Network error", "error");
    }
  }

  return (
    <div className="app-root" style={{ background: "var(--c-bg)" }}>
      {/* Header */}
      <div className="header-bar" style={{ padding: "0 var(--space-4)" }}>
        <div className="header-brand" style={{ marginRight: 'var(--space-4)' }}>
          <FileText size={20} className="text-secondary" />
          End of Day / Z-Report
        </div>

        <div style={{ display: "flex", gap: "var(--space-2)", alignItems: 'center' }}>
          <button className="btn btn-ghost" onClick={loadReports} disabled={isLoading}>
            <RefreshCw size={14} className={isLoading ? "spin" : ""} />
            {isLoading ? "Loading..." : "Refresh"}
          </button>
          <button className="btn btn-secondary" onClick={() => setOverlay("cashier_counter")}>
            <ArrowLeft size={14} /> Back to POS
          </button>
        </div>
      </div>

      <div style={{ flex: 1, padding: "var(--space-5)", display: "flex", gap: "var(--space-5)", overflow: "hidden" }}>
        {/* Left: Actions */}
        <div style={{ width: 320, display: "flex", flexDirection: "column", gap: "var(--space-4)", flexShrink: 0 }}>
          
          <div style={{ background: "var(--c-surface)", borderRadius: "var(--radius-lg)", padding: "var(--space-4)", border: "1px solid var(--c-border)" }}>
            <h3 style={{ fontSize: "var(--fs-section)", fontWeight: 600, color: "var(--c-text-primary)", marginBottom: "var(--space-3)", display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <FilePlus size={18} className="text-secondary" />
              Generate Z-Report
            </h3>
            <div style={{ marginBottom: "var(--space-4)" }}>
              <label className="text-label" style={{ display: "block", marginBottom: "var(--space-1)" }}>Business Day ID (optional)</label>
              <input
                type="text"
                value={selectedDayId}
                onChange={(e) => setSelectedDayId(e.target.value)}
                style={{
                  width: "100%", padding: "8px 12px", borderRadius: "var(--radius-md)",
                  border: "1px solid var(--c-border)", background: "var(--c-surface-2)",
                  color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", outline: "none"
                }}
              />
            </div>
            <button className="btn btn-primary" onClick={handleGenerate} disabled={isGenerating} style={{ width: "100%", height: '36px' }}>
              {isGenerating ? <RefreshCw size={14} className="spin" /> : <FilePlus size={14} />}
              {isGenerating ? "Generating..." : "Generate Z-Report"}
            </button>
          </div>

          {isOwner && (
            <div style={{ background: "var(--c-danger-bg)", borderRadius: "var(--radius-lg)", padding: "var(--space-4)", border: "1px solid rgba(239, 68, 68, 0.2)" }}>
              <h3 style={{ fontSize: "var(--fs-section)", fontWeight: 600, color: "var(--c-danger)", marginBottom: "var(--space-3)", display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <AlertCircle size={18} />
                Day Reopen (Owner)
              </h3>
              <div style={{ marginBottom: "var(--space-4)" }}>
                <label className="text-label" style={{ display: "block", marginBottom: "var(--space-1)", color: 'var(--c-danger)' }}>Reason</label>
                <input
                  type="text"
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  style={{
                    width: "100%", padding: "8px 12px", borderRadius: "var(--radius-md)",
                    border: "1px solid var(--c-danger)", background: "var(--c-surface)",
                    color: "var(--c-text-primary)", fontSize: "var(--fs-standard)", outline: "none"
                  }}
                />
              </div>
              <button className="btn btn-danger" onClick={handleReopen} style={{ width: "100%", height: '36px' }}>
                <RotateCcw size={14} /> Reopen Day
              </button>
            </div>
          )}
        </div>

        {/* Right: Reports List */}
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h3 style={{ fontSize: "var(--fs-section)", fontWeight: 600, color: "var(--c-text-secondary)" }}>Previous Z-Reports</h3>
          
          {reports.length === 0 && !isLoading && (
            <div style={{ color: "var(--c-text-muted)", padding: "var(--space-6)", textAlign: "center", display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
              <FileText size={48} opacity={0.2} />
              No Z-Reports found.
            </div>
          )}
          
          {reports.map((r) => (
            <div
              key={r.id}
              style={{
                background: "var(--c-surface)", borderRadius: "var(--radius-lg)", padding: "var(--space-4)",
                border: "1px solid var(--c-border)", display: "flex", flexDirection: "column", gap: "var(--space-3)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "var(--fs-section)", fontWeight: 600, color: "var(--c-text-primary)" }}>
                  Report {r.id.slice(-8)}
                </span>
                <span
                  style={{
                    fontSize: "var(--fs-label)", fontWeight: 600, padding: "2px 8px", borderRadius: "var(--radius-pill)",
                    background: r.status === "signed_off" ? "var(--c-success-bg)" : "var(--c-info-bg)",
                    color: r.status === "signed_off" ? "var(--c-success)" : "var(--c-info)",
                  }}
                >
                  {r.status === "signed_off" ? "Signed Off" : "Generated"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-2)", fontSize: "var(--fs-secondary)" }}>
                <div><span style={{ color: "var(--c-text-muted)" }}>Sales:</span> <span style={{ color: "var(--c-success)", fontWeight: 500 }}>{fmt(r.total_sales)}</span></div>
                <div><span style={{ color: "var(--c-text-muted)" }}>Refunds:</span> <span style={{ color: "var(--c-danger)", fontWeight: 500 }}>{fmt(r.total_refunds)}</span></div>
                <div><span style={{ color: "var(--c-text-muted)" }}>Voids:</span> <span style={{ color: "var(--c-warning)", fontWeight: 500 }}>{fmt(r.total_voids)}</span></div>
                <div><span style={{ color: "var(--c-text-muted)" }}>Cancels:</span> <span style={{ color: "var(--c-warning)", fontWeight: 500 }}>{fmt(r.total_cancels)}</span></div>
                <div><span style={{ color: "var(--c-text-muted)" }}>Expected:</span> <span style={{ color: "var(--c-text-primary)", fontWeight: 500 }}>{fmt(r.cash_expected)}</span></div>
                <div><span style={{ color: "var(--c-text-muted)" }}>Actual:</span> <span style={{ color: "var(--c-text-primary)", fontWeight: 500 }}>{fmt(r.cash_actual)}</span></div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "var(--space-1)", paddingTop: "var(--space-3)", borderTop: "1px solid var(--c-border)" }}>
                <div style={{ fontSize: "var(--fs-standard)" }}>
                  <span style={{ color: "var(--c-text-muted)", marginRight: 'var(--space-1)' }}>Variance:</span>
                  <span style={{ color: r.variance === 0 ? "var(--c-success)" : "var(--c-danger)", fontWeight: 700 }}>
                    {fmt(r.variance)}
                  </span>
                </div>
                {r.status === "generated" && (
                  <button className="btn btn-primary" onClick={() => handleSignOff(r.id)} style={{ height: '32px' }}>
                    <CheckCircle2 size={14} /> Sign Off
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
