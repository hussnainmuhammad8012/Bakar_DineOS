'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import {
  BarChart3, TrendingUp, ShoppingCart, Package, Wallet, Clock,
  Truck, Heart, Star, Shield, XCircle, ChevronRight,
  Download, Play, Loader2, RefreshCcw, Calendar, Filter,
} from 'lucide-react';
import type { ReportCategory } from '@pos/reports-engine';

// ── Category config ──────────────────────────────────────────────────────────
const CATEGORIES: { key: ReportCategory; label: string; icon: React.ComponentType<any>; color: string }[] = [
  { key: 'sales',       label: 'Sales',        icon: TrendingUp,   color: 'text-emerald-400' },
  { key: 'orders',      label: 'Orders',        icon: ShoppingCart, color: 'text-blue-400' },
  { key: 'items',       label: 'Items',         icon: Package,      color: 'text-amber-400' },
  { key: 'variants',    label: 'Variants',      icon: BarChart3,    color: 'text-purple-400' },
  { key: 'finance',     label: 'Finance',       icon: Wallet,       color: 'text-cyan-400' },
  { key: 'due',         label: 'Due / Credit',  icon: Clock,        color: 'text-orange-400' },
  { key: 'inventory',   label: 'Inventory',     icon: Package,      color: 'text-lime-400' },
  { key: 'delivery',    label: 'Delivery',      icon: Truck,        color: 'text-rose-400' },
  { key: 'loyalty',     label: 'Loyalty',       icon: Heart,        color: 'text-pink-400' },
  { key: 'reviews',     label: 'Reviews',       icon: Star,         color: 'text-yellow-400' },
  { key: 'compliance',  label: 'Compliance',    icon: Shield,       color: 'text-teal-400' },
  { key: 'cancelled',   label: 'Cancelled',     icon: XCircle,      color: 'text-red-400' },
];

// ── Format cell ──────────────────────────────────────────────────────────────
function formatCell(value: any, type: string): string {
  if (value === null || value === undefined) return '—';
  switch (type) {
    case 'currency':   return `PKR ${Number(value).toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;
    case 'number':     return Number(value).toLocaleString('en-PK');
    case 'percentage': return `${Number(value).toFixed(2)}%`;
    case 'date':       return new Date(value).toLocaleDateString('en-PK');
    case 'boolean':    return value ? 'Yes' : 'No';
    default:           return String(value);
  }
}

// ── Export to CSV ──────────────────────────────────────────────────────────
function exportCsv(columns: any[], rows: any[], reportTitle: string) {
  const header = columns.map((c: any) => c.label_en).join(',');
  const csvRows = rows.map((row: any) =>
    columns.map((c: any) => {
      const v = row[c.key];
      const s = formatCell(v, c.type);
      return `"${s.replace(/"/g, '""')}"`;
    }).join(',')
  );
  const blob = new Blob([header + '\n' + csvRows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${reportTitle.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Report Runner Panel ──────────────────────────────────────────────────────
function ReportRunner({ report }: { report: any }) {
  const today = new Date().toISOString().split('T')[0]!;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]!;

  const [from, setFrom] = useState(thirtyDaysAgo);
  const [to, setTo] = useState(today);
  const [result, setResult] = useState<{ rows: any[]; totals: any; total_rows: number } | null>(null);

  const run = useMutation({
    mutationFn: () =>
      apiClient.post<{ success: boolean; data: any }>(`/reports/${report.key}/execute`, { from, to }),
    onSuccess: (res) => setResult(res.data),
  });

  const columns: any[] = report.columns ?? [];

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-100">{report.title?.en ?? report.key}</h3>
          <p className="text-sm text-slate-400 mt-0.5 capitalize">{report.category} report</p>
        </div>
        <div className="flex items-center gap-2">
          {result && (
            <button
              onClick={() => exportCsv(columns, result.rows, report.title?.en ?? report.key)}
              className="btn btn-ghost btn-sm flex items-center gap-1.5"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
          )}
          <button
            onClick={() => run.mutate()}
            disabled={run.isPending}
            className="btn btn-primary flex items-center gap-2"
          >
            {run.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run Report
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-brand border border-slate-700/60 bg-slate-800/40 p-3">
        <div className="flex items-center gap-2 flex-shrink-0">
          <Filter className="h-4 w-4 text-slate-500" />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm flex-1">
          <Calendar className="h-4 w-4 text-slate-500 flex-shrink-0" />
          <span className="text-slate-400">From</span>
          <input
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
            className="input py-1 text-sm max-w-[130px]"
          />
          <span className="text-slate-400">To</span>
          <input
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
            className="input py-1 text-sm max-w-[130px]"
          />
        </div>
        {result && (
          <span className="text-xs text-slate-500 flex-shrink-0">{result.total_rows} row{result.total_rows !== 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Error */}
      {run.isError && (
        <div className="rounded-brand border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          <div className="flex items-center justify-between">
            <p className="font-semibold">Report execution failed</p>
            <span className="text-[10px] bg-red-500/20 px-1.5 py-0.5 rounded uppercase tracking-tighter">Live Update</span>
          </div>
          <p className="mt-1 opacity-80 text-xs font-mono break-all bg-black/20 p-2 rounded">
            {(() => {
              const err = run.error as any;
              const msg = err?.body?.details || err?.body?.error?.message || err?.body?.error || err?.message || 'Unknown error';
              return typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
            })()}
          </p>
        </div>
      )}

      {/* Results table */}
      {result && (
        <div className="rounded-brand border border-slate-700/60 overflow-x-auto max-h-[60vh] max-w-full">
          <table className="w-full text-sm min-w-max">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-slate-700/60 bg-slate-800">
                {columns.map((col: any) => (
                  <th
                    key={col.key}
                    className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider text-slate-500 ${
                      col.align === 'right' ? 'text-right' :
                      col.align === 'center' ? 'text-center' : 'text-left'
                    }`}
                  >
                    {col.label_en}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/40">
              {result.rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-10 text-center text-slate-500">
                    No data for this date range.
                  </td>
                </tr>
              ) : result.rows.map((row: any, i: number) => (
                <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                  {columns.map((col: any) => (
                    <td
                      key={col.key}
                      className={`py-2.5 px-4 text-slate-300 ${
                        col.align === 'right' ? 'text-right font-mono' :
                        col.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      {formatCell(row[col.key], col.type)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {/* Totals row */}
            {result.totals && Object.keys(result.totals).filter(k => k !== '_aggregates').length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-600 bg-slate-800/80 font-semibold">
                  {columns.map((col: any, i: number) => (
                    <td
                      key={col.key}
                      className={`py-2.5 px-4 text-slate-200 ${
                        col.align === 'right' ? 'text-right font-mono' :
                        col.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      {i === 0 ? 'Total' : result.totals[col.key] !== undefined
                        ? formatCell(result.totals[col.key], col.type)
                        : ''}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {!result && !run.isPending && (
        <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
          <BarChart3 className="h-12 w-12 opacity-30" />
          <p className="text-sm">Set your date range and click <strong className="text-slate-400">Run Report</strong></p>
        </div>
      )}
    </div>
  );
}

// ── Main ReportsTab ──────────────────────────────────────────────────────────
export default function ReportsTab() {
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory>('sales');
  const [selectedReport, setSelectedReport] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['reports-catalog'],
    queryFn: () => apiClient.get<{ success: boolean; reports: any[] }>('/reports/catalog'),
  });

  const allReports = data?.reports ?? [];
  const categoryReports = allReports.filter(r => r.category === selectedCategory);
  const currentCategory = CATEGORIES.find(c => c.key === selectedCategory)!;

  return (
    <div className="flex h-full gap-5 overflow-hidden" style={{ minHeight: '600px' }}>
      {/* Left: category + report list */}
      <div className="w-52 shrink-0 flex flex-col gap-4">
        {/* Category selector */}
        <div className="space-y-0.5">
          <p className="px-2 text-xs font-semibold uppercase tracking-widest text-slate-500 mb-2">Categories</p>
          {CATEGORIES.map(cat => {
            const Icon = cat.icon;
            const count = allReports.filter(r => r.category === cat.key).length;
            return (
              <button
                key={cat.key}
                onClick={() => { setSelectedCategory(cat.key); setSelectedReport(null); }}
                className={`nav-item w-full ${selectedCategory === cat.key ? 'nav-item-active' : ''}`}
              >
                <Icon className={`h-4 w-4 ${cat.color}`} />
                <span className="flex-1 text-left">{cat.label}</span>
                <span className="text-xs text-slate-500">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle: report list */}
      <div className="w-48 shrink-0 border-l border-slate-700/60 pl-4">
        <p className="px-1 text-xs font-semibold uppercase tracking-widest text-slate-500 mb-2">
          {currentCategory?.label} Reports
        </p>
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-slate-500 mt-4" />
        ) : categoryReports.length === 0 ? (
          <p className="text-xs text-slate-500 mt-4">No reports in this category.</p>
        ) : categoryReports.map(r => (
          <button
            key={r.key}
            onClick={() => setSelectedReport(r)}
            className={`nav-item w-full group ${selectedReport?.key === r.key ? 'nav-item-active' : ''}`}
          >
            <span className="flex-1 text-left text-sm leading-tight">{r.title?.en ?? r.key}</span>
            <ChevronRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        ))}
      </div>

      {/* Right: runner */}
      <div className="flex-1 min-w-0 border-l border-slate-700/60 pl-5 overflow-y-auto">
        {selectedReport ? (
          <ReportRunner key={selectedReport.key} report={selectedReport} />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
            {(() => {
              const Cat = currentCategory?.icon ?? BarChart3;
              return <Cat className="h-14 w-14 opacity-20" />;
            })()}
            <p className="text-sm">Select a report from the list to run it.</p>
            <p className="text-xs text-slate-600">{allReports.length} reports available across all categories</p>
          </div>
        )}
      </div>
    </div>
  );
}
