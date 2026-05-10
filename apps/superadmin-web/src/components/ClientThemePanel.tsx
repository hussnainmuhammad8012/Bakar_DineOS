'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Palette, Save, Loader2, CheckCircle2 } from 'lucide-react';

export default function ClientThemePanel({ clientId }: { clientId: string }) {
  const qc = useQueryClient();
  const [lightPrimary, setLightPrimary] = useState('#10b981');
  const [darkPrimary, setDarkPrimary] = useState('#10b981');
  const [defaultMode, setDefaultMode] = useState('system');
  const [logoUrl, setLogoUrl] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['client-theme', clientId],
    queryFn: () => api.get<{ theme: any }>(`/clients/${clientId}/theme`),
  });

  useEffect(() => {
    if (data?.theme) {
      setLightPrimary(data.theme.light_tokens?.primary || '#10b981');
      setDarkPrimary(data.theme.dark_tokens?.primary || '#10b981');
      setDefaultMode(data.theme.default_mode || 'system');
      setLogoUrl(data.theme.logo_url || '');
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: () => api.patch(`/clients/${clientId}/theme`, {
      lightTokens: { primary: lightPrimary },
      darkTokens: { primary: darkPrimary },
      defaultMode,
      logoUrl,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-theme', clientId] });
    },
  });

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-emerald-500" /></div>;

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-slate-100">Theme Configuration</h2>
        <p className="mt-1 text-sm text-slate-400">
          Customize the brand colors for this client's POS and Web interfaces.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Light Mode */}
        <div className="glass-panel p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Light Mode</h3>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-500 font-semibold uppercase">Primary Color</label>
            <div className="flex items-center gap-3">
              <input 
                type="color" 
                value={lightPrimary} 
                onChange={(e) => setLightPrimary(e.target.value)}
                className="w-10 h-10 rounded border-0 bg-transparent cursor-pointer"
              />
              <input 
                type="text" 
                value={lightPrimary} 
                onChange={(e) => setLightPrimary(e.target.value)}
                className="glass-input h-9 font-mono text-xs"
              />
            </div>
          </div>
          <div className="mt-4 p-4 rounded-lg bg-white flex items-center justify-center border border-slate-200">
             <div className="px-4 py-2 rounded-lg text-white text-xs font-bold" style={{ backgroundColor: lightPrimary }}>
                BUTTON PREVIEW
             </div>
          </div>
        </div>

        {/* Dark Mode */}
        <div className="glass-panel p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Dark Mode</h3>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-500 font-semibold uppercase">Primary Color</label>
            <div className="flex items-center gap-3">
              <input 
                type="color" 
                value={darkPrimary} 
                onChange={(e) => setDarkPrimary(e.target.value)}
                className="w-10 h-10 rounded border-0 bg-transparent cursor-pointer"
              />
              <input 
                type="text" 
                value={darkPrimary} 
                onChange={(e) => setDarkPrimary(e.target.value)}
                className="glass-input h-9 font-mono text-xs"
              />
            </div>
          </div>
          <div className="mt-4 p-4 rounded-lg bg-slate-900 flex items-center justify-center border border-slate-800">
             <div className="px-4 py-2 rounded-lg text-white text-xs font-bold" style={{ backgroundColor: darkPrimary }}>
                BUTTON PREVIEW
             </div>
          </div>
        </div>
      </div>

      {/* Logo Configuration */}
      <div className="glass-panel p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Logo Configuration</h3>
        <div className="space-y-2">
          <label className="text-xs text-slate-500 font-semibold uppercase">Logo URL</label>
          <input 
            type="text" 
            value={logoUrl} 
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.png"
            className="glass-input h-10"
          />
        </div>
        {logoUrl && (
          <div className="p-4 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center">
             <img src={logoUrl} alt="Preview" className="max-h-16 object-contain" />
          </div>
        )}
      </div>

      <div className="glass-panel p-6 space-y-4">
         <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Default Mode</h3>
         <select 
           value={defaultMode} 
           onChange={(e) => setDefaultMode(e.target.value)}
           className="glass-input"
         >
           <option value="system">Follow System</option>
           <option value="light">Force Light</option>
           <option value="dark">Force Dark</option>
         </select>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="btn-premium flex items-center gap-2"
        >
          {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save Theme Config
        </button>
      </div>

      {mutation.isSuccess && (
        <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 size={16} />
          Theme updated successfully!
        </div>
      )}
    </div>
  );
}
