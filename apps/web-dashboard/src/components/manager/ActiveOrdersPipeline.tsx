'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { clsx } from 'clsx';

const STATUSES = ['open', 'in_kitchen', 'ready', 'paid'] as const;
const LABELS: Record<string, string> = { open: 'Open', in_kitchen: 'In Kitchen', ready: 'Ready', paid: 'Paid' };
const COLORS: Record<string, string> = { open: 'badge-blue', in_kitchen: 'badge-yellow', ready: 'badge-green', paid: 'badge-gray' };

export default function ActiveOrdersPipeline() {
  const { data } = useQuery({
    queryKey: ['orders', 'pipeline'],
    queryFn: () => apiClient.get<{ orders: any[] }>('/orders?status=open,in_kitchen,ready&limit=50'),
    refetchInterval: 10_000,
  });
  const orders = data?.orders ?? [];
  const grouped = STATUSES.reduce((acc, s) => {
    acc[s] = orders.filter(o => o.status === s);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Active Orders Pipeline</span>
        <span className="badge badge-blue">{orders.length} active</span>
      </div>
      <div className="card-body grid grid-cols-4 gap-4">
        {STATUSES.map(status => (
          <div key={status} className="rounded-brand border border-slate-700/40 bg-slate-800/30 p-3">
            <div className="mb-3 flex items-center justify-between">
              <span className={clsx('badge', COLORS[status])}>{LABELS[status]}</span>
              <span className="text-xs text-slate-400">{grouped[status]?.length}</span>
            </div>
            <div className="space-y-2">
              {(grouped[status] ?? []).slice(0, 8).map(o => (
                <div key={o.id} className="rounded bg-slate-900/60 p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-200">#{o.bill_number ?? o.id.slice(-4)}</span>
                    <span className="text-xs text-slate-500">{o.order_type}</span>
                  </div>
                  <p className="text-xs text-slate-400">{o.items_count} items · PKR {o.total_pkr?.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
