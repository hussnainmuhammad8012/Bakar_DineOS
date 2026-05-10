'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { 
  ArrowLeft, LifeBuoy, Send, Shield, User, 
  Clock, CheckCircle2, AlertTriangle, Loader2 
} from 'lucide-react';

interface Message {
  id: string;
  author_type: string;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [reply, setReply] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => api.get<{ ticket: any; messages: Message[] }>(`/tickets/${id}`),
    enabled: !!id,
  });

  const mutation = useMutation({
    mutationFn: (body: string) => api.post(`/tickets/${id}/messages`, { body, isInternal }),
    onSuccess: () => {
      setReply('');
      qc.invalidateQueries({ queryKey: ['ticket', id] });
    },
  });

  const { data: admins } = useQuery({
    queryKey: ['admins'],
    queryFn: () => api.get<{ data: any[] }>('/admins'),
  });

  const assignMutation = useMutation({
    mutationFn: (adminId: string) => api.patch(`/tickets/${id}/assign`, { adminId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ticket', id] }),
  });

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-emerald-500" /></div>;
  if (error || !data) return <div className="p-4 bg-red-500/10 text-red-400 rounded-lg">Ticket not found</div>;

  const { ticket, messages } = data;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => router.push('/dashboard/tickets')} className="p-2 hover:bg-white/5 rounded-lg text-slate-400">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">{ticket.subject}</h1>
            <span className="text-xs font-mono text-slate-500">#{ticket.ticket_number}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{ticket.client_name} · {ticket.category}</p>
        </div>
        <div className="flex items-center gap-4">
           <div className="flex flex-col items-end">
             <label className="text-[9px] uppercase font-bold text-slate-500 mb-1">Assignee</label>
             <select 
               className="glass-input h-8 text-xs py-0 w-32 bg-slate-900"
               value={ticket.assigned_to_superadmin_id || ''}
               onChange={(e) => assignMutation.mutate(e.target.value)}
             >
               <option value="">Unassigned</option>
               {admins?.data.map((a: any) => (
                 <option key={a.id} value={a.id}>{a.full_name}</option>
               ))}
             </select>
           </div>
           <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 uppercase tracking-wider">
             {ticket.status.replace('_', ' ')}
           </span>
        </div>
      </div>

      <div className="glass-panel overflow-hidden flex flex-col h-[600px]">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-900/20">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-4 ${m.author_type === 'superadmin' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                m.is_internal ? 'bg-amber-500/20 text-amber-400' : 
                m.author_type === 'superadmin' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-blue-500/20 text-blue-400'
              }`}>
                {m.author_type === 'superadmin' ? <Shield size={14} /> : <User size={14} />}
              </div>
              <div className={`max-w-[70%] space-y-1 ${m.author_type === 'superadmin' ? 'text-right' : ''}`}>
                <div className={`p-3 rounded-2xl text-sm ${
                  m.is_internal ? 'bg-amber-500/10 border border-amber-500/20 text-amber-200' :
                  m.author_type === 'superadmin' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-100' : 'bg-slate-800 text-slate-200'
                }`}>
                  {m.is_internal && <span className="text-[9px] font-bold block mb-1 opacity-50">INTERNAL NOTE</span>}
                  {m.body}
                </div>
                <time className="text-[10px] text-slate-500 px-1">
                  {new Date(m.created_at).toLocaleString()}
                </time>
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-white/5 bg-slate-900/40">
          <div className="flex items-center gap-3 mb-2 px-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input 
                type="checkbox" 
                checked={isInternal} 
                onChange={(e) => setIsInternal(e.target.checked)}
                className="accent-amber-500 w-3.5 h-3.5"
              />
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isInternal ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-400'}`}>
                Internal Note
              </span>
            </label>
          </div>
          <div className="flex gap-2">
            <input 
              className="glass-input h-10 text-sm" 
              placeholder={isInternal ? "Type internal note..." : "Type your reply..."}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && reply.trim() && mutation.mutate(reply)}
            />
            <button 
              disabled={!reply.trim() || mutation.isPending}
              onClick={() => mutation.mutate(reply)}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                isInternal ? 'bg-amber-500 hover:bg-amber-400' : 'bg-emerald-500 hover:bg-emerald-400'
              } text-white disabled:opacity-50`}
            >
              {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
