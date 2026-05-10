'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { PackageSearch } from 'lucide-react';
import Link from 'next/link';

export default function LowStockAlerts() {
  const { data } = useQuery({
    queryKey: ['inventory', 'alerts'],
    queryFn: () => apiClient.get<{ alerts: any[] }>('/inventory/low-stock'),
  });
  const alerts = data?.alerts ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Low Stock Alerts</span>
        <Link href="/inventory" className="text-xs text-brand-400 hover:text-brand-300">View inventory</Link>
      </div>
      <div className="card-body">
        {alerts.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-400">
            <PackageSearch className="h-4 w-4" />
            All items above reorder threshold
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map(a => (
              <div key={a.id} className="flex items-center justify-between rounded-brand bg-red-900/20 px-3 py-2">
                <span className="text-sm text-slate-200">{a.name}</span>
                <span className="text-xs text-red-400">{a.on_hand} {a.unit} left</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
