'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { CheckCircle, XCircle } from 'lucide-react';

export default function VoidApprovalQueue() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['voids', 'approval_queue'],
    queryFn: () => apiClient.get<{ items: any[] }>('/orders/voids/pending-approval'),
    refetchInterval: 15_000,
  });
  const approve = useMutation({
    mutationFn: ({ id, pin }: { id: string; pin: string }) =>
      apiClient.post(`/orders/voids/${id}/approve`, { manager_pin: pin }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['voids', 'approval_queue'] }),
  });

  const items = data?.items ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Void / Refund Approval Queue</span>
        {items.length > 0 && <span className="badge badge-red">{items.length} pending</span>}
      </div>
      <div className="card-body space-y-3">
        {items.length === 0 ? (
          <p className="text-center text-sm text-slate-500">Queue is empty</p>
        ) : items.map(item => (
          <div key={item.id} className="flex items-start justify-between gap-3 rounded-brand border border-slate-700/40 p-3">
            <div>
              <p className="text-sm font-medium text-slate-200">#{item.bill_number} · PKR {item.amount?.toLocaleString()}</p>
              <p className="text-xs text-slate-400">By {item.cashier_name} · {item.reason}</p>
            </div>
            <div className="flex gap-1">
              <button className="btn btn-sm bg-emerald-900/40 text-emerald-400 hover:bg-emerald-900/60" title="Approve">
                <CheckCircle className="h-4 w-4" />
              </button>
              <button className="btn btn-sm bg-red-900/40 text-red-400 hover:bg-red-900/60" title="Reject">
                <XCircle className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
