import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Save, Building2, Globe, Clock, Coins, Mail, Phone, MapPin, AlertCircle, Percent, Shield } from 'lucide-react';
import { clsx } from 'clsx';

export default function GeneralTab() {
  const qc = useQueryClient();
  const [formData, setFormData] = useState<any>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tenant-settings'],
    queryFn: () => apiClient.get<any>('/tenants/settings'),
  });

  useEffect(() => {
    if (data) {
      setFormData(data);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (payload: any) => apiClient.patch('/tenants/settings', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenant-settings'] });
    },
  });

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-48 bg-slate-800/40 rounded-xl" />
        <div className="h-64 bg-slate-800/40 rounded-xl" />
      </div>
    );
  }

  if (error || (!isLoading && !formData)) {
    const apiError = error as any;
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="p-4 rounded-full bg-red-500/10 mb-4">
          <AlertCircle className="h-10 w-10 text-red-500" />
        </div>
        <h3 className="text-lg font-bold text-slate-100">Failed to load settings</h3>
        <p className="text-slate-400 mt-1 max-w-xs">
          {(() => {
            const msg = apiError?.body?.message || apiError?.body?.error?.message || apiError?.message || 'There was an error connecting to the configuration service.';
            return typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
          })()}
        </p>
        {apiError?.status && (
          <p className="text-xs text-slate-500 mt-2 font-mono">Status Code: {apiError.status}</p>
        )}
        <button onClick={() => refetch()} className="btn btn-secondary mt-6">Try Again</button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Business Identity */}
      <div className="card">
        <div className="card-header flex items-center gap-2">
          <div className="p-2 rounded-lg bg-brand-500/10">
            <Building2 className="h-4 w-4 text-brand-500" />
          </div>
          <h3 className="text-sm font-semibold text-slate-100">Business Identity</h3>
        </div>
        <div className="card-body grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="col-span-2 md:col-span-1">
            <label className="label">Display Name</label>
            <input
              type="text"
              className="input"
              value={formData.client?.display_name || ''}
              onChange={e => setFormData({ ...formData, client: { ...formData.client, display_name: e.target.value } })}
              placeholder="e.g. Pizza Planet Mall"
            />
          </div>
          <div className="col-span-2 md:col-span-1">
            <label className="label">Legal Entity Name</label>
            <input
              type="text"
              className="input bg-slate-800/50 text-slate-500 cursor-not-allowed"
              value={formData.client?.legal_name || ''}
              disabled
            />
          </div>
          <div className="col-span-2 md:col-span-1">
            <label className="label">Primary Contact Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input type="email" className="input pl-10" value={formData.client?.contact_email || ''} disabled />
            </div>
          </div>
          <div className="col-span-2 md:col-span-1">
            <label className="label">Head Office Phone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input type="tel" className="input pl-10" value={formData.client?.contact_phone || ''} disabled />
            </div>
          </div>
        </div>
      </div>

      {/* Taxation & Compliance */}
      <div className="card">
        <div className="card-header flex items-center gap-2">
          <div className="p-2 rounded-lg bg-emerald-500/10">
            <Shield className="h-4 w-4 text-emerald-500" />
          </div>
          <h3 className="text-sm font-semibold text-slate-100">Taxation & Compliance</h3>
        </div>
        <div className="card-body grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label className="label">NTN Number</label>
            <input
              type="text"
              className="input"
              value={formData.client?.ntn || ''}
              onChange={e => setFormData({ ...formData, client: { ...formData.client, ntn: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">STRN Number</label>
            <input
              type="text"
              className="input"
              value={formData.client?.strn || ''}
              onChange={e => setFormData({ ...formData, client: { ...formData.client, strn: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">Default GST Rate (%)</label>
            <div className="relative">
              <Percent className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="number"
                className="input pl-10"
                value={formData.settings?.default_gst_pct || 0}
                onChange={e => setFormData({ ...formData, settings: { ...formData.settings, default_gst_pct: Number(e.target.value) } })}
              />
            </div>
          </div>
          <div>
            <label className="label">Default Service Charge (%)</label>
            <input
              type="number"
              className="input"
              value={formData.settings?.default_service_charge_pct || 0}
              onChange={e => setFormData({ ...formData, settings: { ...formData.settings, default_service_charge_pct: Number(e.target.value) } })}
            />
          </div>
        </div>
      </div>

      {/* Regional Settings */}
      <div className="card">
        <div className="card-header flex items-center gap-2">
          <div className="p-2 rounded-lg bg-blue-500/10">
            <Globe className="h-4 w-4 text-blue-500" />
          </div>
          <h3 className="text-sm font-semibold text-slate-100">Regional & Localization</h3>
        </div>
        <div className="card-body grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label className="label">Default Currency</label>
            <div className="flex items-center gap-2 px-3 h-10 bg-slate-800/50 border border-slate-700/60 rounded-brand text-slate-400">
              <Coins className="h-4 w-4" />
              <span className="text-sm font-medium">PKR (Pakistani Rupee)</span>
            </div>
          </div>
          <div>
            <label className="label">Default Time Zone</label>
            <div className="flex items-center gap-2 px-3 h-10 bg-slate-800/50 border border-slate-700/60 rounded-brand text-slate-400">
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">{formData.client?.default_timezone || 'Asia/Karachi'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 bg-[#0f172a]/80 backdrop-blur-md py-4 border-t border-slate-700/60 flex items-center justify-between">
        <p className="text-xs text-slate-500">Last updated: {new Date().toLocaleDateString()}</p>
        <button
          onClick={() => saveMutation.mutate(formData)}
          disabled={saveMutation.isPending}
          className={clsx('btn btn-primary min-w-[160px] gap-2 shadow-lg shadow-brand-500/10', saveMutation.isPending && 'animate-pulse')}
        >
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>
    </div>
  );
}
