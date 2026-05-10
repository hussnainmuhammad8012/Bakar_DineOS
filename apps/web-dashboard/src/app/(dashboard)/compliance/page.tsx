'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { RefreshCw, XCircle, CheckCircle, Wifi } from 'lucide-react';

export default function CompliancePage() {
  const qc = useQueryClient();
  const { data: summary } = useQuery({
    queryKey: ['compliance', 'fbr', 'summary-full'],
    queryFn: () => apiClient.get<any>('/compliance/fbr/summary'),
  });
  const { data: queue } = useQuery({
    queryKey: ['compliance', 'fbr', 'queue'],
    queryFn: () => apiClient.get<{ items: any[] }>('/compliance/fbr/queue?limit=50'),
  });

  const retry = useMutation({
    mutationFn: (id: string) => apiClient.post(`/compliance/fbr/queue/${id}/retry`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['compliance'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">FBR Compliance</h1>
        <button className="btn btn-outline">
          <Wifi className="h-4 w-4" /> Test Connection
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Submitted (24h)', value: summary?.submitted_24h ?? '—', cls: 'text-emerald-400' },
          { label: 'Success Rate', value: summary?.success_pct != null ? `${summary.success_pct}%` : '—', cls: 'text-emerald-400' },
          { label: 'Pending', value: summary?.pending ?? '—', cls: 'text-yellow-400' },
          { label: 'Rejected', value: summary?.rejected ?? '—', cls: 'text-red-400' },
          { label: 'Retry Queue', value: summary?.retry_queue ?? '—', cls: 'text-yellow-400' },
          { label: 'Avg Latency', value: summary?.avg_latency_ms != null ? `${summary.avg_latency_ms}ms` : '—', cls: 'text-slate-300' },
        ].map(({ label, value, cls }) => (
          <div key={label} className="kpi-tile">
            <span className="kpi-label">{label}</span>
            <span className={`text-2xl font-bold ${cls}`}>{value}</span>
          </div>
        ))}
      </div>

      {/* Queue browser */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <span className="font-semibold">Invoice Queue</span>
          <button onClick={() => qc.invalidateQueries({ queryKey: ['compliance'] })} className="btn btn-ghost btn-sm">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
        <table className="data-table">
          <thead>
            <tr><th>PLT #</th><th>Date</th><th>Amount</th><th>Status</th><th>Attempts</th><th>Error</th><th></th></tr>
          </thead>
          <tbody>
            {(queue?.items ?? []).length === 0 ? (
              <tr><td colSpan={7} className="py-10 text-center text-slate-500">Queue is empty</td></tr>
            ) : (queue?.items ?? []).map(item => (
              <tr key={item.id}>
                <td className="font-mono text-xs">{item.plt_number}</td>
                <td className="text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</td>
                <td className="tabular-nums">PKR {item.amount?.toLocaleString()}</td>
                <td>
                  <span className={`badge ${
                    item.status === 'submitted' ? 'badge-green'
                    : item.status === 'rejected' ? 'badge-red'
                    : 'badge-yellow'
                  }`}>{item.status}</span>
                </td>
                <td className="tabular-nums text-slate-400">{item.attempts}/{item.max_attempts}</td>
                <td className="max-w-xs truncate text-xs text-red-400">{item.last_error ?? '—'}</td>
                <td>
                  <button onClick={() => retry.mutate(item.id)} className="btn btn-ghost btn-icon btn-sm" title="Retry">
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
