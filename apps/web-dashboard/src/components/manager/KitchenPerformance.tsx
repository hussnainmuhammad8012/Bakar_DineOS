'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export default function KitchenPerformance() {
  const { data } = useQuery({
    queryKey: ['kitchen', 'performance'],
    queryFn: () => apiClient.get<any>('/kitchen/performance'),
    refetchInterval: 60_000,
  });
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Kitchen Performance</span>
      </div>
      <div className="card-body grid grid-cols-3 gap-4">
        {[
          { label: 'Avg Ticket Time', value: data?.avg_ticket_min != null ? `${data.avg_ticket_min}m` : '—' },
          { label: 'On-Time %', value: data?.on_time_pct != null ? `${data.on_time_pct}%` : '—' },
          { label: 'Station Load', value: data?.station_load ?? '—' },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-brand border border-slate-700/40 bg-slate-800/40 p-3 text-center">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 text-lg font-semibold text-slate-100">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
