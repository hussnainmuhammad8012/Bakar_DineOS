/**
 * EodReportScreen — TRANSFORMATION_PLAN Phase 5
 *
 * POS desktop UI for End-of-Day / Z-Report workflow:
 *   - Generate Z-Report (with prerequisites check)
 *   - Sign-off Z-Report
 *   - Day Reopen (Owner-only)
 * Follows DESIGN_GUIDE.md tokens and light/dark theming.
 */
import React, { useState, useEffect } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useToast } from "../hooks/useToast.ts";
import { Button } from "@pos/ui-pos";

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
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
    <div className="eod-screen" style={{ display: "flex", flexDirection: "column", height: "100vh", background: "var(--color-bg, #0f1117)" }}>
      {/* Header */}
      <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--color-border, #2e3347)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text, #f0f2f8)" }}>End of Day / Z-Report</h1>
        <div style={{ display: "flex", gap: 12 }}>
          <Button variant="ghost" onClick={loadReports} disabled={isLoading}>{isLoading ? "Loading…" : "Refresh"}</Button>
          <Button variant="ghost" onClick={() => setOverlay("cashier_counter")}>Back to POS</Button>
        </div>
      </div>

      <div style={{ flex: 1, padding: 24, display: "flex", gap: 24, overflow: "hidden" }}>
        {/* Left: Actions */}
        <div style={{ width: 320, display: "flex", flexDirection: "column", gap: 16, flexShrink: 0 }}>
          <div style={{ background: "var(--color-surface, #1a1d27)", borderRadius: 12, padding: 20, border: "1px solid var(--color-border, #2e3347)" }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--color-text, #f0f2f8)", marginBottom: 12 }}>Generate Z-Report</h3>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Business Day ID (optional)</span>
              <input
                type="text"
                value={selectedDayId}
                onChange={(e) => setSelectedDayId(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border, #2e3347)",
                  background: "var(--color-surface-2, #22263a)",
                  color: "var(--color-text, #f0f2f8)",
                  fontSize: 14,
                }}
              />
            </label>
            <Button variant="primary" onClick={handleGenerate} disabled={isGenerating} style={{ width: "100%" }}>
              {isGenerating ? "Generating…" : "Generate Z-Report"}
            </Button>
          </div>

          {isOwner && (
            <div style={{ background: "var(--color-surface, #1a1d27)", borderRadius: 12, padding: 20, border: "1px solid var(--color-border, #2e3347)" }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--color-text, #f0f2f8)", marginBottom: 12 }}>Day Reopen (Owner)</h3>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
                <span style={{ fontSize: 13, color: "var(--color-text-muted, #8891aa)" }}>Reason</span>
                <input
                  type="text"
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--color-border, #2e3347)",
                    background: "var(--color-surface-2, #22263a)",
                    color: "var(--color-text, #f0f2f8)",
                    fontSize: 14,
                  }}
                />
              </label>
              <Button variant="danger" onClick={handleReopen} style={{ width: "100%" }}>Reopen Day</Button>
            </div>
          )}
        </div>

        {/* Right: Reports List */}
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--color-text-muted, #8891aa)" }}>Z-Reports</h3>
          {reports.length === 0 && (
            <div style={{ color: "var(--color-text-muted, #8891aa)", fontSize: 14, padding: 24, textAlign: "center" }}>
              No Z-Reports found.
            </div>
          )}
          {reports.map((r) => (
            <div
              key={r.id}
              style={{
                background: "var(--color-surface, #1a1d27)",
                borderRadius: 12,
                padding: 20,
                border: "1px solid var(--color-border, #2e3347)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: "var(--color-text, #f0f2f8)" }}>Report {r.id.slice(-8)}</span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "4px 10px",
                    borderRadius: 20,
                    background: r.status === "signed_off" ? "rgba(34,197,94,0.15)" : "rgba(79,110,247,0.15)",
                    color: r.status === "signed_off" ? "var(--color-success, #22c55e)" : "var(--color-primary, #4f6ef7)",
                  }}
                >
                  {r.status === "signed_off" ? "Signed Off" : "Generated"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, fontSize: 13 }}>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Sales:</span> <span style={{ color: "var(--color-success, #22c55e)" }}>{fmt(r.total_sales)}</span></div>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Refunds:</span> <span style={{ color: "var(--color-danger, #ef4444)" }}>{fmt(r.total_refunds)}</span></div>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Voids:</span> <span style={{ color: "var(--color-warning, #f59e0b)" }}>{fmt(r.total_voids)}</span></div>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Cancels:</span> <span style={{ color: "var(--color-warning, #f59e0b)" }}>{fmt(r.total_cancels)}</span></div>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Expected:</span> <span style={{ color: "var(--color-text, #f0f2f8)" }}>{fmt(r.cash_expected)}</span></div>
                <div><span style={{ color: "var(--color-text-muted, #8891aa)" }}>Actual:</span> <span style={{ color: "var(--color-text, #f0f2f8)" }}>{fmt(r.cash_actual)}</span></div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                <span style={{ fontSize: 13 }}>
                  <span style={{ color: "var(--color-text-muted, #8891aa)" }}>Variance:</span>{" "}
                  <span style={{ color: r.variance === 0 ? "var(--color-success, #22c55e)" : "var(--color-danger, #ef4444)", fontWeight: 700 }}>
                    {fmt(r.variance)}
                  </span>
                </span>
                {r.status === "generated" && (
                  <Button variant="primary" onClick={() => handleSignOff(r.id)}>Sign Off</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
