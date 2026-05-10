'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export default function CashDrawerStatus() {
  const { data } = useQuery({
    queryKey: ['cash-drawer', 'status'],
    queryFn: () => apiClient.get<any>('/cash-drawer/status'),
    refetchInterval: 30_000,
  });
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Cash Drawer Status</span>
      </div>
      <div className="card-body grid grid-cols-3 gap-4">
        {[
          { label: 'Opening Float', value: `PKR ${data?.opening_float?.toLocaleString() ?? '—'}` },
          { label: 'Expected Cash', value: `PKR ${data?.expected_cash?.toLocaleString() ?? '—'}` },
          { label: 'Variance', value: data?.variance != null ? `PKR ${data.variance.toLocaleString()}` : '—' },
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

