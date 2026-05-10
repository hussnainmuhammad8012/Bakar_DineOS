'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Receipt, Check, FileText, Bell, Loader2 } from 'lucide-react';

export default function InvoicesPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', statusFilter],
    queryFn: () => api.get<{ data: any[] }>(`/invoices?status=${statusFilter}`),
  });

  const markPaid = useMutation({
    mutationFn: (id: string) => api.patch(`/invoices/${id}/status`, { status: 'paid' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices'] }),
  });

  const sendReminder = useMutation({
    mutationFn: (id: string) => api.post(`/invoices/${id}/remind`, {}),
  });

  return (
    <div className="space-y-6">
      {/* ... existing header and filters ... */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Invoices</h1>
          <p className="text-sm text-slate-400 mt-1">Global billing and aging report</p>
        </div>
      </div>

      <div className="flex gap-2">
        {['all', 'draft', 'open', 'paid', 'void', 'uncollectible'].map(s => (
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

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left">
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Invoice #</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Client</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Amount</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Status</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Due Date</th>
              <th className="px-5 py-3 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    {[...Array(6)].map((_, j) => <td key={j} className="px-5 py-4"><div className="h-4 bg-slate-800 rounded animate-pulse" /></td>)}
                  </tr>
                ))
              : data?.data.map((inv: any) => (
                  <tr key={inv.id} className="border-b border-white/5 hover:bg-white/3">
                    <td className="px-5 py-3 font-mono text-xs text-slate-300">{inv.invoice_number}</td>
                    <td className="px-5 py-3 font-semibold text-slate-200">{inv.client_name}</td>
                    <td className="px-5 py-3 font-bold text-emerald-400">PKR {Number(inv.total_pkr).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${inv.status === 'paid' ? 'bg-emerald-500/15 text-emerald-400' : inv.status === 'open' ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-700 text-slate-400'}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">{new Date(inv.due_date).toLocaleDateString()}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {inv.status === 'open' && (
                          <>
                            <button 
                              onClick={() => sendReminder.mutate(inv.id)} 
                              disabled={sendReminder.isPending}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-all"
                              title="Send Reminder"
                            >
                              {sendReminder.isPending ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
                            </button>
                            <button onClick={() => markPaid.mutate(inv.id)} className="text-xs text-emerald-400 hover:bg-emerald-500/10 px-2 py-1 rounded">
                              Mark Paid
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            {!isLoading && !data?.data.length && (
              <tr>
                <td colSpan={6} className="px-5 py-16 text-center text-slate-500">
                  <Receipt size={28} className="mx-auto mb-3 text-slate-700" />
                  No invoices found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
