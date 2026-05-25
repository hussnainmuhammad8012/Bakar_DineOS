'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { AlertTriangle, FileText, Search } from 'lucide-react';

const MODULE_COLORS: Record<string, string> = {
  auth:          'bg-blue-500/15 text-blue-400',
  clients:       'bg-emerald-500/15 text-emerald-400',
  feature_flags: 'bg-purple-500/15 text-purple-400',
  billing:       'bg-amber-500/15 text-amber-400',
  licenses:      'bg-teal-500/15 text-teal-400',
};

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const [moduleFilter, setModuleFilter] = useState('');
  const [clientId, setClientId] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-logs', page, moduleFilter, clientId],
    queryFn: () =>
      api.get<{ data: any[]; total: number; page: number }>(
        `/audit-logs?page=${page}&limit=50${moduleFilter ? `&module=${moduleFilter}` : ''}${clientId ? `&client_id=${clientId}` : ''}`
      ),
    placeholderData: (prev) => prev,
  });

  const totalPages = Math.ceil((data?.total ?? 0) / 50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Platform Audit Logs</h1>
        <p className="text-sm text-slate-400 mt-1">{data?.total ?? 0} total entries</p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="glass-input h-9 pl-9 text-xs"
            placeholder="Filter by Client ID (UUID)…"
            value={clientId}
            onChange={e => { setClientId(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="glass-input h-9 text-xs w-40"
          value={moduleFilter}
          onChange={e => { setModuleFilter(e.target.value); setPage(1); }}
        >
          <option value="">All Modules</option>
          {['auth', 'clients', 'feature_flags', 'billing', 'licenses'].map(m => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} /> {(error as Error).message}
        </div>
      )}

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left">
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Time</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Client</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Module</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Action</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Actor</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Description</th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? [...Array(10)].map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    {[...Array(6)].map((_, j) => (
                      <td key={j} className="px-5 py-3">
                        <div className="h-3.5 bg-slate-800 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              : data?.data.map((log: any) => (
                  <tr key={log.id} className="border-b border-white/5 hover:bg-white/3">
                    <td className="px-5 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.occurred_at).toLocaleString('en-PK')}
                    </td>
                    <td className="px-5 py-2.5 text-xs text-slate-400 max-w-[140px] truncate">
                      {log.client_name || log.tenant_id?.slice(0, 8) || '—'}
                    </td>
                    <td className="px-5 py-2.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${MODULE_COLORS[log.module] ?? 'bg-slate-700 text-slate-400'}`}>
                        {log.module}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-xs text-slate-300">{log.action}</td>
                    <td className="px-5 py-2.5 text-[10px] text-slate-500">{log.actor_type}</td>
                    <td className="px-5 py-2.5 text-xs text-slate-500 max-w-[240px] truncate">{log.description || '—'}</td>
                  </tr>
                ))}
            {!isLoading && !data?.data.length && (
              <tr>
                <td colSpan={6} className="px-5 py-16 text-center text-slate-500">
                  <FileText size={28} className="mx-auto mb-3 text-slate-700" />
                  No audit logs found
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between">
            <span className="text-xs text-slate-500">Page {page} of {totalPages} · {data?.total} entries</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-40 hover:bg-slate-700 text-xs">Previous</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-40 hover:bg-slate-700 text-xs">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
