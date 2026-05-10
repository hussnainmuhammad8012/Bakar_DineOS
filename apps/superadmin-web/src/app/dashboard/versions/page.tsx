'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Smartphone, Plus, UploadCloud, AlertTriangle, Loader2, X } from 'lucide-react';

export default function VersionsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ appName: 'pos-desktop', versionSemver: '', releaseChannel: 'stable', downloadUrl: '', releaseNotes: '', isMinimumRequired: false });

  const { data, isLoading, error } = useQuery({
    queryKey: ['versions'],
    queryFn: () => api.get<{ data: any[] }>('/versions'),
  });

  const mutation = useMutation({
    mutationFn: () => api.post('/versions', form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['versions'] }); setShowModal(false); },
  });

  const yankMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/versions/${id}/yank`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['versions'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">App Versions</h1>
          <p className="text-sm text-slate-400 mt-1">Manage OTA updates for POS Desktop and Mobile Apps</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-premium flex items-center gap-2">
          <Plus size={16} /> Publish Release
        </button>
      </div>

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left">
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">App</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Version</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Channel</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Released</th>
              <th className="px-5 py-3 text-xs text-slate-400 uppercase">Status</th>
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
              : data?.data.map((v: any) => (
                  <tr key={v.id} className={`border-b border-white/5 ${v.is_yanked ? 'opacity-50' : ''}`}>
                    <td className="px-5 py-3 font-semibold text-slate-200">{v.app_name}</td>
                    <td className="px-5 py-3 font-mono text-emerald-400">{v.version_semver}</td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-300">
                        {v.release_channel}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">{new Date(v.released_at).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      {v.is_yanked ? <span className="text-red-400 text-xs font-semibold">Yanked</span> :
                       v.is_minimum_required ? <span className="text-amber-400 text-xs font-semibold">Min. Required</span> :
                       <span className="text-emerald-400 text-xs font-semibold">Available</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!v.is_yanked && (
                        <button onClick={() => yankMutation.mutate(v.id)} className="text-xs text-red-400 hover:bg-red-500/10 px-2 py-1 rounded">
                          Yank
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-8 w-full max-w-md mx-4 space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white">Publish Release</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><X size={20} /></button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><label className="text-[10px] uppercase font-bold text-slate-400">App Name</label>
                <select className="glass-input" value={form.appName} onChange={e => setForm({...form, appName: e.target.value})}>
                  <option value="pos-desktop">POS Desktop</option><option value="mobile-app">Mobile App</option>
                </select></div>
                <div className="space-y-1"><label className="text-[10px] uppercase font-bold text-slate-400">Channel</label>
                <select className="glass-input" value={form.releaseChannel} onChange={e => setForm({...form, releaseChannel: e.target.value})}>
                  <option value="stable">Stable</option><option value="beta">Beta</option><option value="canary">Canary</option>
                </select></div>
              </div>
              <div className="space-y-1"><label className="text-[10px] uppercase font-bold text-slate-400">Version (SemVer)</label>
              <input className="glass-input" placeholder="1.2.4" value={form.versionSemver} onChange={e => setForm({...form, versionSemver: e.target.value})} /></div>
              <div className="space-y-1"><label className="text-[10px] uppercase font-bold text-slate-400">Download URL</label>
              <input className="glass-input" placeholder="https://..." value={form.downloadUrl} onChange={e => setForm({...form, downloadUrl: e.target.value})} /></div>
              <label className="flex items-center gap-2 cursor-pointer mt-2">
                <input type="checkbox" checked={form.isMinimumRequired} onChange={e => setForm({...form, isMinimumRequired: e.target.checked})} className="accent-red-500 w-4 h-4" />
                <span className="text-sm font-semibold text-red-400">Force Update (Minimum Required)</span>
              </label>
            </div>

            <button disabled={!form.versionSemver || mutation.isPending} onClick={() => mutation.mutate()} className="btn-premium w-full">
              {mutation.isPending ? <Loader2 className="animate-spin" size={16}/> : 'Publish'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
