'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AlertTriangle } from 'lucide-react';

export default function SlaBreaches() {
  const { data } = useQuery({
    queryKey: ['orders', 'sla-breaches'],
    queryFn: () => apiClient.get<{ orders: any[] }>('/orders/sla-breaches'),
    refetchInterval: 30_000,
  });
  const orders = data?.orders ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Real-time SLA Breaches</span>
        {orders.length > 0 && <span className="badge badge-red">{orders.length}</span>}
      </div>
      <div className="card-body space-y-2">
        {orders.length === 0 ? (
          <p className="text-center text-sm text-emerald-400">No SLA breaches 🎉</p>
        ) : orders.map(o => (
          <div key={o.id} className="flex items-center gap-3 rounded-brand border border-red-800/40 bg-red-900/20 p-3">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-200">#{o.bill_number} · {o.order_type}</p>
              <p className="text-xs text-red-400">{o.minutes_overdue}m overdue · {o.table_name ?? 'Takeaway'}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
