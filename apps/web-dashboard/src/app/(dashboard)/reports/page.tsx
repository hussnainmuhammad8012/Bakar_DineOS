'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { BarChart3, Download, Filter, ChevronRight, FileText, Calendar } from 'lucide-react';
import { useReactTable, getCoreRowModel, flexRender, type ColumnDef } from '@tanstack/react-table';
import { clsx } from 'clsx';

// Report categories matching the reports-engine
const REPORT_CATEGORIES = [
  { key: 'sales',       label: 'Sales' },
  { key: 'orders',      label: 'Orders' },
  { key: 'items',       label: 'Product' },
  { key: 'finance',     label: 'Finance' },
  { key: 'due',         label: 'Receivables' },
  { key: 'inventory',   label: 'Inventory' },
  { key: 'delivery',    label: 'Delivery' },
  { key: 'loyalty',     label: 'Loyalty' },
  { key: 'compliance',  label: 'Compliance' },
  { key: 'cancelled',   label: 'Cancelled' },
];

export default function ReportsPage() {
  const [selectedCategory, setSelectedCategory] = useState('sales');
  const [reportKey, setReportKey] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState(() => new Date(Date.now() - 7*86400000).toISOString().split('T')[0]!);
  const [dateTo, setDateTo]   = useState(() => new Date().toISOString().split('T')[0]!);

  // Fetch report catalog
  const { data: catalogData } = useQuery({
    queryKey: ['report-catalog'],
    queryFn: () => apiClient.get<{ reports: any[] }>('/reports/catalog'),
  });

  const reports = catalogData?.reports ?? [];
  
  const filteredReports = useMemo(() => {
    return reports.filter(r => r.category === selectedCategory);
  }, [reports, selectedCategory]);

  // Mutation to execute report
  const executeMutation = useMutation({
    mutationFn: (key: string) => apiClient.post(`/reports/${key}/execute`, {
      from: dateFrom,
      to: dateTo
    }),
  });

  const reportResult = (executeMutation.data as any)?.data;
  const reportRows = reportResult?.rows ?? [];
  
  const columns: ColumnDef<Record<string, unknown>>[] = useMemo(() => {
    if (!reportKey) return [];
    const reportDef = reports.find(r => r.key === reportKey);
    if (!reportDef) return [];
    return (reportDef.columns ?? []).map((col: any) => ({
      accessorKey: col.key,
      header: col.label_en || col.key,
      cell: (info: any) => {
        const val = info.getValue();
        if (typeof val === 'number') {
          return <span className="tabular-nums font-medium text-slate-200">{val.toLocaleString()}</span>;
        }
        return <span className="text-slate-300">{String(val ?? '—')}</span>;
      },
    }));
  }, [reportKey, reports]);

  const table = useReactTable({
    data: reportRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const dateRangeInvalid = dateFrom > dateTo;

  const handleRun = () => {
    if (reportKey && !dateRangeInvalid) {
      executeMutation.mutate(reportKey);
    }
  };

  const handleDownload = () => {
    if (!reportKey || reportRows.length === 0) return;

    const keys: string[] = Array.from(
      new Set<string>(
        reportRows.flatMap((row: Record<string, unknown>) => Object.keys(row)),
      ),
    );
    const escapeCsv = (value: unknown) => {
      const raw = value !== null && typeof value === 'object'
        ? JSON.stringify(value)
        : String(value ?? '');
      // Prevent exported text from being interpreted as a spreadsheet formula.
      const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(raw)
        ? `'${raw}`
        : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [
      keys.map(escapeCsv).join(','),
      ...reportRows.map((row: Record<string, unknown>) =>
        keys.map((key) => escapeCsv(row[key])).join(','),
      ),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dineos-${reportKey}-${dateFrom}-to-${dateTo}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full gap-6">
      {/* Sidebar — report categories & list */}
      <aside className="flex w-64 shrink-0 flex-col gap-6">
        <div className="space-y-2">
          <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Domain</p>
          <div className="grid grid-cols-2 gap-1.5">
            {REPORT_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                onClick={() => {
                  setSelectedCategory(cat.key);
                }}
                className={clsx(
                  'flex items-center justify-center rounded-brand px-2 py-2 text-[10px] font-bold uppercase tracking-wider transition-all',
                  selectedCategory === cat.key ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30 shadow-lg shadow-brand-500/10' : 'text-slate-500 border border-slate-800 hover:border-slate-700 hover:text-slate-300'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-1 flex-col space-y-2 overflow-hidden">
          <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Available Reports ({filteredReports.length})</p>
          <div className="flex-1 space-y-1 overflow-y-auto pr-2 scrollbar-thin">
            {filteredReports.map(r => (
              <button
                key={r.key}
                onClick={() => setReportKey(r.key)}
                className={clsx(
                  'group flex w-full items-center justify-between rounded-brand px-3 py-2.5 text-left text-xs transition-all',
                  reportKey === r.key ? 'bg-slate-800 text-slate-100 shadow-md border border-slate-700/50' : 'text-slate-500 hover:bg-slate-800/40 hover:text-slate-300'
                )}
              >
                <span className="flex items-center gap-2">
                  <FileText className={clsx('h-3.5 w-3.5', reportKey === r.key ? 'text-brand-400' : 'opacity-40')} />
                  <span className="truncate max-w-[160px]">{r.title?.en || r.title || r.key}</span>
                </span>
                <ChevronRight className={clsx('h-3 w-3 opacity-0 transition-all transform', reportKey === r.key && 'opacity-100 translate-x-1')} />
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main report runner */}
      <div className="flex flex-1 flex-col gap-4 overflow-hidden">
        {/* Filter bar */}
        <div className="card border-slate-700/60 bg-slate-900/50 shadow-xl">
          <div className="card-body flex flex-wrap items-end gap-6 p-5">
            <div className="flex-1 min-w-[240px]">
               <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-brand-400" />
                {reportKey ? (reports.find(r => r.key === reportKey)?.title?.en || reports.find(r => r.key === reportKey)?.title || reportKey) : 'Intelligence Engine'}
               </h3>
               <p className="text-xs text-slate-500 mt-1">
                {reportKey ? 'Generate historical analytics for this module.' : 'Select a specialized report from the catalog to begin analysis.'}
               </p>
            </div>
            
            <div className="flex items-end gap-3">
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-slate-500">Date Range</label>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                    <input type="date" className="input h-9 w-36 pl-8 text-xs font-medium" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                  </div>
                  <span className="text-slate-600 text-xs">—</span>
                  <div className="relative">
                    <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                    <input type="date" className="input h-9 w-36 pl-8 text-xs font-medium" value={dateTo} onChange={e => setDateTo(e.target.value)} />
                  </div>
                </div>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={handleRun}
                  disabled={!reportKey || executeMutation.isPending || dateRangeInvalid}
                  className="btn btn-primary h-9 px-5 gap-2 shadow-lg shadow-brand-500/20 font-bold text-xs"
                >
                  {executeMutation.isPending ? (
                     <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                  ) : (
                    <Filter className="h-3.5 w-3.5" />
                  )}
                  Execute
                </button>
                <button
                  onClick={handleDownload}
                  disabled={!reportKey || reportRows.length === 0}
                  title="Download the current report as CSV"
                  className="btn btn-outline h-9 border-slate-700 text-slate-300 px-3 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {dateRangeInvalid && (
          <p role="alert" className="text-xs text-red-400">The start date must be on or before the end date.</p>
        )}
        {executeMutation.isError && (
          <p role="alert" className="text-xs text-red-400">
            Report execution failed: {(executeMutation.error as Error).message}
          </p>
        )}

        {/* Results table */}
        <div className="card flex-1 overflow-hidden border-slate-700/60 bg-slate-900/50 shadow-2xl">
          <div className="h-full overflow-auto scrollbar-thin">
            {!reportKey ? (
              <div className="flex h-full flex-col items-center justify-center text-center p-12 opacity-80">
                <div className="relative">
                  <div className="absolute inset-0 animate-ping rounded-full bg-brand-500/20" />
                  <div className="relative rounded-full bg-slate-800/80 p-8 border border-slate-700 shadow-inner">
                    <BarChart3 className="h-16 w-16 text-slate-600" />
                  </div>
                </div>
                <h4 className="text-xl font-bold text-slate-200 mt-8 tracking-tight">Analytical Insights</h4>
                <p className="text-sm text-slate-500 max-w-xs mx-auto mt-3 leading-relaxed">
                  Deep-dive into your business performance with over 45+ specialized reports powered by the DineOS Engine.
                </p>
              </div>
            ) : executeMutation.isPending ? (
              <div className="space-y-4 p-8">
                <div className="flex justify-between items-center mb-4">
                  <div className="h-6 w-48 skeleton rounded-full" />
                  <div className="h-6 w-32 skeleton rounded-full" />
                </div>
                <div className="space-y-3">
                   {[...Array(12)].map((_, i) => <div key={i} className="h-11 w-full skeleton rounded-brand opacity-[0.1]" />)}
                </div>
              </div>
            ) : reportResult ? (
              <table className="data-table">
                <thead>
                  {table.getHeaderGroups().map(hg => (
                    <tr key={hg.id} className="bg-slate-800/80 border-b border-slate-700/60 sticky top-0 z-10 backdrop-blur-md">
                      {hg.headers.map(h => (
                        <th key={h.id} className="py-4 px-5 text-left text-[10px] font-black uppercase tracking-[0.15em] text-slate-500">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length} className="py-24 text-center">
                        <div className="flex flex-col items-center text-slate-500 gap-3">
                          <Filter className="h-10 w-10 opacity-20" />
                          <p className="text-sm font-medium">No records found for this period.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map(row => (
                      <tr key={row.id} className="hover:bg-brand-500/[0.03] transition-colors group">
                        {row.getVisibleCells().map(cell => (
                          <td key={cell.id} className="py-3.5 px-5 text-[13px]">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center p-12">
                 <div className="rounded-full bg-slate-800/30 p-4 mb-4">
                    <Filter className="h-8 w-8 text-slate-600" />
                 </div>
                 <p className="text-sm font-medium text-slate-400">Parameter Selection Complete</p>
                 <p className="text-xs text-slate-500 mt-1 italic">Press "Execute" to query the reporting engine.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
