'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Search, Filter, Eye, RotateCcw, Printer } from 'lucide-react';
import { clsx } from 'clsx';

const STATUS_OPTIONS = ['all', 'open', 'paid', 'voided', 'hold'];
const STATUS_BADGE: Record<string, string> = {
  open: 'badge-blue', paid: 'badge-green', voided: 'badge-red', hold: 'badge-yellow'
};

export default function OrdersPage() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['orders', status, search],
    queryFn: () => apiClient.get<{ orders: any[] }>(
      `/orders?status=${status === 'all' ? '' : status}&search=${encodeURIComponent(search)}&limit=50`
    ),
    refetchInterval: 15_000,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Orders</h1>
        <div className="flex items-center gap-1 rounded-brand border border-slate-700/60 bg-slate-800/40 p-1">
          {STATUS_OPTIONS.map(s => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={clsx(
                'btn btn-sm capitalize',
                status === s ? 'btn-primary' : 'btn-ghost'
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input className="input pl-9 w-64" placeholder="Bill #, phone..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bill #</th>
              <th>Date &amp; Time</th>
              <th>Type</th>
              <th>Table</th>
              <th>Cashier</th>
              <th className="text-right">Total (PKR)</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="py-12 text-center text-slate-500">Loading orders…</td></tr>
            ) : (data?.orders ?? []).length === 0 ? (
              <tr><td colSpan={8} className="py-12 text-center text-slate-500">No orders found</td></tr>
            ) : (data?.orders ?? []).map(order => (
              <tr key={order.id}>
                <td className="font-mono text-xs">{order.bill_number ?? order.id.slice(-6)}</td>
                <td className="text-xs text-slate-400">{new Date(order.created_at).toLocaleString()}</td>
                <td><span className="badge badge-gray capitalize">{order.order_type}</span></td>
                <td>{order.table_name ?? '—'}</td>
                <td>{order.cashier_name ?? '—'}</td>
                <td className="text-right tabular-nums font-semibold">{order.total_pkr?.toLocaleString()}</td>
                <td>
                  <span className={clsx('badge', STATUS_BADGE[order.status] ?? 'badge-gray')}>
                    {order.status}
                  </span>
                </td>
                <td>
                  <div className="flex gap-1">
                    <button className="btn btn-ghost btn-icon btn-sm" title="View details"><Eye className="h-3 w-3" /></button>
                    <button className="btn btn-ghost btn-icon btn-sm" title="Reprint"><Printer className="h-3 w-3" /></button>
                    {order.status === 'paid' && (
                      <button className="btn btn-ghost btn-icon btn-sm text-red-400" title="Void">
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
