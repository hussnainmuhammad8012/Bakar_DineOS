'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { LifeBuoy, Search, AlertTriangle, ChevronRight, Clock, CheckCircle2 } from 'lucide-react';

export default function TicketsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('open');

  const { data, isLoading, error } = useQuery({
    queryKey: ['tickets', statusFilter],
    queryFn: () => api.get<{ data: any[] }>(`/tickets?status=${statusFilter}`),
  });

  const PRIORITY_COLORS: Record<string, string> = {
    urgent: 'text-red-400 bg-red-500/10 border-red-500/20',
    high: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    normal: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    low: 'text-slate-400 bg-slate-500/10 border-slate-500/20',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Support Tickets</h1>
          <p className="text-sm text-slate-400 mt-1">Manage client issues and requests</p>
        </div>
      </div>

      <div className="flex gap-2">
        {['all', 'open', 'pending_client', 'pending_support', 'resolved', 'closed'].map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
              statusFilter === s
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left">
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Ticket</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Client</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Subject</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Priority</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Status</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Opened</th>
              <th className="px-5 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-5 py-4"><div className="h-4 bg-slate-800 rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              : data?.data.map((t: any) => (
                  <tr 
                    key={t.id} 
                    onClick={() => router.push(`/dashboard/tickets/${t.id}`)}
                    className="border-b border-white/5 hover:bg-white/3 cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-slate-300">{t.ticket_number}</td>
                    <td className="px-5 py-3 text-xs text-slate-400">{t.client_name}</td>
                    <td className="px-5 py-3 text-slate-200 font-medium truncate max-w-xs">{t.subject}</td>
                    <td className="px-5 py-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${PRIORITY_COLORS[t.priority]}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400 capitalize">{t.status.replace('_', ' ')}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{new Date(t.created_at).toLocaleDateString()}</td>
                    <td className="px-5 py-3"><ChevronRight size={14} className="text-slate-500" /></td>
                  </tr>
                ))}
            {!isLoading && !data?.data.length && (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center text-slate-500">
                  <LifeBuoy size={28} className="mx-auto mb-3 text-slate-700" />
                  No tickets found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
