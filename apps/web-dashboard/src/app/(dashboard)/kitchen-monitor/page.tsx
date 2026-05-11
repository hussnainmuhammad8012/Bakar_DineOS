'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Timer, Flame, CheckCircle, AlertCircle, Clock, Utensils } from 'lucide-react';
import { clsx } from 'clsx';

interface KdsOrder {
  id: string;
  order_number?: string;
  status: string;
  order_type: string;
  items: { name: string; qty: number; modifiers?: string[] }[];
  created_at: string;
  notes?: string;
  table_number?: string;
}

export default function KitchenMonitorPage() {
  const [filter, setFilter] = useState<'all' | 'sent_to_kitchen' | 'partially_ready' | 'ready'>('all');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['kds', filter],
    queryFn: () => apiClient.get<{ data: any[]; limit: number }>(`/orders/kds?status=${filter === 'all' ? 'sent_to_kitchen,partially_ready,ready' : filter}&limit=100`),
    refetchInterval: 10000,
  });

  const orders: KdsOrder[] = data?.data ?? [];

  useEffect(() => {
    const id = setInterval(() => refetch(), 10000);
    return () => clearInterval(id);
  }, [refetch]);

  const stats = {
    pending: orders.filter(o => o.status === 'sent_to_kitchen').length,
    partially: orders.filter(o => o.status === 'partially_ready').length,
    ready: orders.filter(o => o.status === 'ready').length,
  };

  function elapsedMinutes(createdAt: string) {
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / 60000);
  }

  function getStatusBadge(status: string) {
    if (status === 'sent_to_kitchen') return <span className="badge badge-amber text-[10px] flex items-center gap-1"><Flame className="h-3 w-3" /> Cooking</span>;
    if (status === 'partially_ready') return <span className="badge badge-blue text-[10px] flex items-center gap-1"><Clock className="h-3 w-3" /> Partial</span>;
    if (status === 'ready') return <span className="badge badge-green text-[10px] flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Ready</span>;
    return <span className="badge badge-slate text-[10px]">{status}</span>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Kitchen Monitor</h1>
          <p className="text-sm text-slate-500">Real-time order queue and ticket status for kitchen staff.</p>
        </div>
        <div className="flex gap-2">
          {(['all','sent_to_kitchen','partially_ready','ready'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)} className={clsx('btn btn-sm', filter === f ? 'btn-primary' : 'btn-ghost border-slate-700/60 text-slate-400')}>
              {f === 'all' ? 'All' : f.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400"><Flame className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Cooking</p><p className="text-2xl font-bold text-white">{stats.pending}</p></div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400"><Clock className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Partial</p><p className="text-2xl font-bold text-white">{stats.partially}</p></div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400"><CheckCircle className="h-6 w-6" /></div>
            <div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Ready</p><p className="text-2xl font-bold text-white">{stats.ready}</p></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <p className="text-slate-500 col-span-full">Loading tickets...</p>
        ) : orders.length === 0 ? (
          <p className="text-slate-500 col-span-full">No tickets in queue.</p>
        ) : (
          orders.map(o => {
            const mins = elapsedMinutes(o.created_at);
            const isLate = mins > 20;
            return (
              <div key={o.id} className={clsx('card p-4 border-slate-700/40', isLate ? 'bg-red-950/20' : 'bg-slate-900/40')}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Utensils className="h-4 w-4 text-slate-400" />
                    <span className="font-semibold text-white">{o.order_number ?? o.id.slice(0, 8)}</span>
                    <span className="text-[10px] uppercase text-slate-500">{o.order_type}</span>
                    {o.table_number && <span className="badge badge-slate text-[10px]">Table {o.table_number}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={clsx('text-xs font-mono', isLate ? 'text-red-400' : 'text-slate-400')}><Timer className="h-3 w-3 inline" /> {mins}m</span>
                    {getStatusBadge(o.status)}
                  </div>
                </div>
                <div className="space-y-1">
                  {o.items?.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-start justify-between text-sm">
                      <span className="text-slate-300">{item.qty}x {item.name}</span>
                    </div>
                  )) ?? <span className="text-xs text-slate-500">No items</span>}
                </div>
                {o.notes && (
                  <div className="mt-3 text-xs text-amber-400 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> {o.notes}</div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
