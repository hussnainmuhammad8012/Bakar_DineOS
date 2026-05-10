'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { ShoppingCart } from 'lucide-react';

export default function ActiveOrdersTile() {
  const { data } = useQuery({
    queryKey: ['orders', 'live'],
    queryFn: () => apiClient.get<{ total: number; by_outlet: { name: string; count: number }[] }>(
      '/orders/live-count'
    ),
    refetchInterval: 15_000,
  });

  return (
    <div className="card h-full">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Active Orders</span>
        <ShoppingCart className="h-4 w-4 text-brand-400" />
      </div>
      <div className="card-body">
        <div className="mb-4 text-center">
          <p className="text-5xl font-bold text-slate-50 tabular-nums">{data?.total ?? '—'}</p>
          <p className="mt-1 text-xs text-slate-400">across all branches</p>
        </div>
        <div className="space-y-2">
          {(data?.by_outlet ?? []).map(o => (
            <div key={o.name} className="flex items-center justify-between text-sm">
              <span className="text-slate-400">{o.name}</span>
              <span className="badge badge-blue">{o.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
