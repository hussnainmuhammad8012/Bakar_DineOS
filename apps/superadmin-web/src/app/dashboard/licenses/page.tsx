'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Plus, Key, Copy, CheckCheck, AlertTriangle, Loader2, X } from 'lucide-react';

export default function LicensesPage() {
  const qc = useQueryClient();
  const [copied, setCopied] = useState<string | null>(null);
  const [genModal, setGenModal] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [genForm, setGenForm] = useState({ clientId: '', outletId: '', count: '1', label: '' });
  const [statusFilter, setStatusFilter] = useState('issued');

  const { data, isLoading, error } = useQuery({
    queryKey: ['licenses', statusFilter],
    queryFn: () => api.get<{ data: any[] }>(`/licenses?status=${statusFilter}`),
  });

  const revokeMutation = useMutation({
    mutationFn: () => api.patch(`/licenses/${revokeId}/revoke`, { reason: revokeReason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['licenses'] });
      setRevokeId(null);
      setRevokeReason('');
    },
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.post('/licenses/generate', {
        clientId: genForm.clientId,
        outletId: genForm.outletId || undefined,
        count: parseInt(genForm.count),
        label: genForm.label || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['licenses'] });
      setGenModal(false);
    },
  });

  const copyToClipboard = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const STATUS_COLORS: Record<string, string> = {
    issued:    'bg-blue-500/15 text-blue-400 border-blue-500/20',
    activated: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    revoked:   'bg-red-500/15 text-red-400 border-red-500/20',
    expired:   'bg-slate-700 text-slate-500 border-slate-600/20',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">License Keys</h1>
          <p className="text-sm text-slate-400 mt-1">{data?.data.length ?? 0} keys shown</p>
        </div>
        <button onClick={() => setGenModal(true)} className="btn-premium flex items-center gap-2">
          <Plus size={16} /> Generate Keys
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {['all', 'issued', 'activated', 'revoked', 'expired'].map(s => (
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

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} /> {(error as Error).message}
        </div>
      )}

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left">
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Key</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Client</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Outlet</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Label</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Status</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Issued</th>
              <th className="px-5 py-3 w-20" />
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 bg-slate-800 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              : data?.data.map((lic: any) => (
                  <tr key={lic.id} className="border-b border-white/5 hover:bg-white/3">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-300">{lic.key_value}</span>
                        <button
                          onClick={() => copyToClipboard(lic.key_value)}
                          className="text-slate-600 hover:text-slate-300 transition-colors"
                        >
                          {copied === lic.key_value ? <CheckCheck size={13} className="text-emerald-400" /> : <Copy size={13} />}
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-400 text-xs">{lic.client_name || '—'}</td>
                    <td className="px-5 py-3 text-slate-400 text-xs">{lic.outlet_name || '—'}</td>
                    <td className="px-5 py-3 text-slate-500 text-xs">{lic.issued_to_device_label || '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[lic.status] || STATUS_COLORS.expired}`}>
                        {lic.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {new Date(lic.issued_at).toLocaleDateString('en-PK')}
                    </td>
                    <td className="px-5 py-3">
                      {lic.status === 'issued' || lic.status === 'activated' ? (
                        <button
                          onClick={() => setRevokeId(lic.id)}
                          className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2 py-1 rounded transition-all"
                        >
                          Revoke
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
            {!isLoading && !data?.data.length && (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center text-slate-500">
                  <Key size={28} className="mx-auto mb-3 text-slate-700" />
                  No license keys found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Generate Modal */}
      {genModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-8 w-full max-w-md mx-4 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Generate License Keys</h2>
              <button onClick={() => setGenModal(false)} className="text-slate-400 hover:text-slate-200"><X size={20} /></button>
            </div>

            <FormField label="Client ID *">
              <input className="glass-input text-xs" value={genForm.clientId} onChange={e => setGenForm(f => ({ ...f, clientId: e.target.value }))} placeholder="UUID of the client" />
            </FormField>
            <FormField label="Outlet ID (optional)">
              <input className="glass-input text-xs" value={genForm.outletId} onChange={e => setGenForm(f => ({ ...f, outletId: e.target.value }))} placeholder="Leave blank for client-level" />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Count (max 20)">
                <input type="number" min={1} max={20} className="glass-input" value={genForm.count} onChange={e => setGenForm(f => ({ ...f, count: e.target.value }))} />
              </FormField>
              <FormField label="Device Label">
                <input className="glass-input" value={genForm.label} onChange={e => setGenForm(f => ({ ...f, label: e.target.value }))} placeholder="Counter 1" />
              </FormField>
            </div>

            {generateMutation.error && (
              <div className="text-red-400 text-xs">{(generateMutation.error as Error).message}</div>
            )}

            <button
              disabled={!genForm.clientId || generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              className="btn-premium w-full"
            >
              {generateMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : 'Generate'}
            </button>
          </div>
        </div>
      )}

      {/* Revoke Modal */}
      {revokeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-6 w-full max-w-sm mx-4 space-y-4">
            <h2 className="text-lg font-bold text-white">Revoke License Key</h2>
            <p className="text-sm text-slate-400">This is irreversible. The POS device using this key will be locked out immediately.</p>
            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reason *</label>
              <textarea rows={2} className="glass-input mt-1.5 resize-none" value={revokeReason} onChange={e => setRevokeReason(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <button
                disabled={!revokeReason.trim() || revokeMutation.isPending}
                onClick={() => revokeMutation.mutate()}
                className="flex-1 btn-premium bg-red-600 hover:bg-red-500"
              >
                {revokeMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Revoke'}
              </button>
              <button onClick={() => { setRevokeId(null); setRevokeReason(''); }} className="flex-1 px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm font-medium hover:bg-slate-700 transition-all">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  );
}
