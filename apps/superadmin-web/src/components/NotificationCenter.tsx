'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Loader2, Info, AlertTriangle, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';

export default function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ data: any[] }>('/notifications'),
    refetchInterval: 60_000, // Poll every minute
  });

  const readMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const readAllMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unreadCount = data?.data.filter(n => !n.read_at).length ?? 0;

  const getIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
      case 'danger': return <AlertCircle className="text-red-400" size={16} />;
      case 'warning': return <AlertTriangle className="text-amber-400" size={16} />;
      default: return <Info className="text-blue-400" size={16} />;
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-all relative"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-[10px] font-bold text-white flex items-center justify-center rounded-full border-2 border-[#0b1120]">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-3 w-80 bg-slate-900 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-50 rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-slate-800/50">
              <h3 className="text-sm font-bold text-white">Notifications</h3>
              {unreadCount > 0 && (
                <button 
                  onClick={() => readAllMutation.mutate()}
                  className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold uppercase tracking-wider"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-[400px] overflow-y-auto scrollbar-hide">
              {isLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="animate-spin text-slate-600" size={20} /></div>
              ) : data?.data.length ? (
                data.data.map((n) => (
                  <div 
                    key={n.id} 
                    className={`px-4 py-3 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors cursor-pointer relative ${!n.read_at ? 'bg-emerald-500/5' : ''}`}
                    onClick={() => !n.read_at && readMutation.mutate(n.id)}
                  >
                    {!n.read_at && <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" />}
                    <div className="flex gap-3">
                      <div className="mt-0.5">{getIcon(n.severity)}</div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-bold leading-tight ${!n.read_at ? 'text-white' : 'text-slate-400'}`}>
                          {n.title_en}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                          {n.body_en}
                        </p>
                        <p className="text-[9px] text-slate-600 mt-1.5 uppercase font-bold tracking-widest">
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-12 text-center">
                  <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Check className="text-slate-600" size={20} />
                  </div>
                  <p className="text-sm text-slate-500">All caught up!</p>
                </div>
              )}
            </div>

            {data?.data.length ? (
              <a href="/dashboard/notifications" className="block py-2 text-center text-[10px] text-slate-500 hover:text-slate-300 font-bold uppercase tracking-widest bg-slate-900/80 border-t border-white/5">
                View all notifications
              </a>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
