'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Bike, Timer, TrendingUp, DollarSign, Package, AlertTriangle, Ban, Search } from 'lucide-react';

interface RiderPerf {
  rider_id: string;
  display_name: string;
  delivered_count: number;
  cancelled_count: number;
  total_assigned: number;
  avg_delivery_minutes: number;
  total_fees: number;
  total_cod_collected: number;
}

export default function RiderPerformancePage() {
  const qc = useQueryClient();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const queryString = (from ? `from=${from}` : '') + (to ? `&to=${to}` : '');

  const { data, isLoading } = useQuery({
    queryKey: ['riders', 'performance', from, to],
    queryFn: () => apiClient.get<{ data: RiderPerf[] }>(`/riders/performance?${queryString}`),
  });

  const { data: ridersData } = useQuery({
    queryKey: ['riders'],
    queryFn: () => apiClient.get<{ data: any[] }>('/riders'),
  });

  const blockRider = useMutation({
    mutationFn: ({ id, is_blocked, reason }: { id: string; is_blocked: boolean; reason?: string }) => apiClient.patch(`/riders/${id}/block`, { is_blocked, reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['riders'] }),
  });

  const perf = data?.data ?? [];
  const riders = ridersData?.data ?? [];

  const filtered = perf.filter(r => r.display_name.toLowerCase().includes(search.toLowerCase()));

  const totals = filtered.reduce((acc, r) => ({
    delivered: acc.delivered + Number(r.delivered_count),
    cancelled: acc.cancelled + Number(r.cancelled_count),
    cod: acc.cod + Number(r.total_cod_collected),
    fees: acc.fees + Number(r.total_fees),
  }), { delivered: 0, cancelled: 0, cod: 0, fees: 0 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Rider Performance</h1>
          <p className="text-sm text-slate-500">Track delivery metrics, COD reconciliation, and rider efficiency.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400"><Package className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Delivered</p><p className="text-2xl font-bold text-white">{totals.delivered}</p></div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400"><AlertTriangle className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Cancelled</p><p className="text-2xl font-bold text-white">{totals.cancelled}</p></div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400"><DollarSign className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">COD Collected</p><p className="text-2xl font-bold text-white">PKR {totals.cod.toLocaleString()}</p></div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400"><DollarSign className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Total Fees</p><p className="text-2xl font-bold text-white">PKR {totals.fees.toLocaleString()}</p></div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input w-full pl-9" placeholder="Search riders..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <input className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} />
          <input className="input" type="date" value={to} onChange={e => setTo(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rider</th>
                <th className="text-right">Assigned</th>
                <th className="text-right">Delivered</th>
                <th className="text-right">Cancelled</th>
                <th className="text-right">Avg Time</th>
                <th className="text-right">COD</th>
                <th className="text-right">Fees</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-500">No rider data.</td></tr>
              ) : (
                filtered.map(r => {
                  const riderInfo = riders.find(rid => rid.id === r.rider_id);
                  const isBlocked = riderInfo?.is_blocked ?? false;
                  return (
                    <tr key={r.rider_id}>
                      <td className="font-medium text-white flex items-center gap-2">
                        <Bike className="h-4 w-4 text-slate-400" />
                        {r.display_name}
                        {isBlocked && <span className="badge badge-red text-[10px]">Blocked</span>}
                      </td>
                      <td className="text-right text-slate-400">{r.total_assigned}</td>
                      <td className="text-right text-emerald-400 font-semibold">{r.delivered_count}</td>
                      <td className="text-right text-red-400">{r.cancelled_count}</td>
                      <td className="text-right text-slate-400 flex items-center justify-end gap-1"><Timer className="h-3 w-3" /> {r.avg_delivery_minutes}m</td>
                      <td className="text-right text-slate-300">PKR {Number(r.total_cod_collected).toLocaleString()}</td>
                      <td className="text-right text-slate-300">PKR {Number(r.total_fees).toLocaleString()}</td>
                      <td className="text-right">
                        <button onClick={() => blockRider.mutate({ id: r.rider_id, is_blocked: !isBlocked, ...(isBlocked ? {} : { reason: 'Performance review' }) })} className="btn btn-ghost btn-icon btn-sm">
                          {isBlocked ? <TrendingUp className="h-3.5 w-3.5 text-emerald-400" /> : <Ban className="h-3.5 w-3.5 text-red-400" />}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
