'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { MapPin, Wifi, WifiOff, AlertTriangle, Building2, Store } from 'lucide-react';

export default function FleetPage() {
  const [statusFilter, setStatusFilter] = useState('all');

  const { data, isLoading, error } = useQuery({
    queryKey: ['fleet', statusFilter],
    queryFn: () => api.get<{ data: any[] }>(`/fleet?status=${statusFilter}`),
    refetchInterval: 15_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Branch Fleet Status</h1>
          <p className="text-sm text-slate-400 mt-1">Real-time connectivity map of all branches</p>
        </div>
        <div className="flex gap-2">
          {['all', 'online', 'offline'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                statusFilter === s
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} /> {(error as Error).message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
        {isLoading
          ? [...Array(8)].map((_, i) => <div key={i} className="glass-panel h-32 animate-pulse" />)
          : data?.data.map((branch: any) => (
              <div key={branch.outlet_id} className={`glass-panel p-5 border-l-4 ${branch.is_online ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    {branch.is_online ? <Wifi size={16} className="text-emerald-400" /> : <WifiOff size={16} className="text-red-400" />}
                    <h3 className="font-bold text-white truncate max-w-[150px]">{branch.outlet_name}</h3>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${branch.is_online ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                    {branch.is_online ? 'ONLINE' : 'OFFLINE'}
                  </span>
                </div>
                
                <div className="space-y-1.5 mb-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Building2 size={12} /> <span className="truncate">{branch.client_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <MapPin size={12} /> <span>{branch.city || 'Unknown Location'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Store size={12} /> <span>{branch.active_devices_count} active devices</span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-500 pt-3 border-t border-white/5">
                  Last heartbeat: {branch.last_heartbeat_at ? new Date(branch.last_heartbeat_at).toLocaleTimeString() : 'Never'}
                  {!branch.is_online && branch.consecutive_offline_minutes > 0 && (
                    <span className="block text-red-400 mt-0.5">Offline for {branch.consecutive_offline_minutes} mins</span>
                  )}
                </div>
              </div>
            ))}
        
        {!isLoading && !data?.data.length && (
          <div className="col-span-full py-16 text-center text-slate-500">
            <MapPin size={32} className="mx-auto mb-3 text-slate-700" />
            No branches found matching filter
          </div>
        )}
      </div>
    </div>
  );
}
