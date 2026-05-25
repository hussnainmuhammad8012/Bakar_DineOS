'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Plus, Pencil, Check, X, Loader2, AlertTriangle, CreditCard } from 'lucide-react';

export default function PlansPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '', displayName: '', description: '',
    basePricePkr: '', perBranchPricePkr: '0', perDevicePricePkr: '0',
    maxBranches: '', maxDevicesPerBranch: '', defaultBillingCycle: 'monthly',
    isPublic: true,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get<{ data: any[] }>('/plans'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        basePricePkr: parseFloat(form.basePricePkr),
        perBranchPricePkr: form.perBranchPricePkr === '' ? 0 : parseFloat(form.perBranchPricePkr),
        perDevicePricePkr: form.perDevicePricePkr === '' ? 0 : parseFloat(form.perDevicePricePkr),
        maxBranches: form.maxBranches === '' ? null : parseInt(form.maxBranches, 10),
        maxDevicesPerBranch: form.maxDevicesPerBranch === '' ? null : parseInt(form.maxDevicesPerBranch, 10),
      };
      return api.post('/plans', payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans'] }); setShowCreate(false); resetForm(); },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/plans/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plans'] }),
  });

  const resetForm = () => setForm({
    code: '', displayName: '', description: '',
    basePricePkr: '', perBranchPricePkr: '0', perDevicePricePkr: '0',
    maxBranches: '', maxDevicesPerBranch: '', defaultBillingCycle: 'monthly', isPublic: true,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Subscription Plans</h1>
          <p className="text-sm text-slate-400 mt-1">{data?.data.length ?? 0} plans configured</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-premium flex items-center gap-2">
          <Plus size={16} /> Create Plan
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} /> {(error as Error).message}
        </div>
      )}

      {/* Plans grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {isLoading
          ? [...Array(3)].map((_, i) => (
              <div key={i} className="glass-panel p-6 h-48 animate-pulse" />
            ))
          : data?.data.map((plan: any) => (
              <div key={plan.id} className={`glass-panel p-6 space-y-4 border transition-all duration-200 ${plan.is_active ? 'border-white/10 hover:border-white/20' : 'border-white/5 opacity-60'}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CreditCard size={16} className="text-emerald-400" />
                      <h3 className="font-bold text-white">{plan.display_name}</h3>
                    </div>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">{plan.code}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${plan.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700 text-slate-500'}`}>
                    {plan.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {plan.description && (
                  <p className="text-xs text-slate-400">{plan.description}</p>
                )}

                <div className="space-y-1.5">
                  <PriceRow label="Base" value={plan.base_price_pkr} cycle={plan.default_billing_cycle} />
                  {Number(plan.per_branch_price_pkr) > 0 && (
                    <PriceRow label="Per Branch" value={plan.per_branch_price_pkr} />
                  )}
                  {Number(plan.per_device_price_pkr) > 0 && (
                    <PriceRow label="Per Device" value={plan.per_device_price_pkr} />
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/5 text-xs text-slate-500">
                  <span>{plan.client_count ?? 0} clients</span>
                  <span>·</span>
                  <span>{plan.max_branches ? `Max ${plan.max_branches} branches` : 'Unlimited branches'}</span>
                </div>

                <button
                  onClick={() => toggleActiveMutation.mutate({ id: plan.id, isActive: !plan.is_active })}
                  disabled={toggleActiveMutation.isPending}
                  className={`w-full text-xs py-2 rounded-lg font-medium transition-all ${
                    plan.is_active
                      ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                      : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                  }`}
                >
                  {plan.is_active ? 'Deactivate Plan' : 'Activate Plan'}
                </button>
              </div>
            ))}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-8 w-full max-w-lg mx-4 space-y-5 max-h-[90vh] overflow-y-auto scrollbar-hide">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Create Subscription Plan</h2>
              <button onClick={() => { setShowCreate(false); resetForm(); }} className="text-slate-400 hover:text-slate-200">
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Code *">
                <input className="glass-input" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="starter" />
              </FormField>
              <FormField label="Display Name *">
                <input className="glass-input" value={form.displayName} onChange={e => setForm(f => ({ ...f, displayName: e.target.value }))} placeholder="Starter Plan" />
              </FormField>
            </div>

            <FormField label="Description">
              <textarea rows={2} className="glass-input resize-none" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description…" />
            </FormField>

            <div className="grid grid-cols-3 gap-3">
              <FormField label="Base Price (PKR) *">
                <input type="number" className="glass-input" value={form.basePricePkr} onChange={e => setForm(f => ({ ...f, basePricePkr: e.target.value }))} placeholder="5000" />
              </FormField>
              <FormField label="Per Branch">
                <input type="number" className="glass-input" value={form.perBranchPricePkr} onChange={e => setForm(f => ({ ...f, perBranchPricePkr: e.target.value }))} />
              </FormField>
              <FormField label="Per Device">
                <input type="number" className="glass-input" value={form.perDevicePricePkr} onChange={e => setForm(f => ({ ...f, perDevicePricePkr: e.target.value }))} />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Max Branches (blank = unlimited)">
                <input type="number" className="glass-input" value={form.maxBranches} onChange={e => setForm(f => ({ ...f, maxBranches: e.target.value }))} />
              </FormField>
              <FormField label="Max Devices/Branch">
                <input type="number" className="glass-input" value={form.maxDevicesPerBranch} onChange={e => setForm(f => ({ ...f, maxDevicesPerBranch: e.target.value }))} />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Billing Cycle">
                <select className="glass-input" value={form.defaultBillingCycle} onChange={e => setForm(f => ({ ...f, defaultBillingCycle: e.target.value }))}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </FormField>
              <FormField label="Visibility">
                <select className="glass-input" value={String(form.isPublic)} onChange={e => setForm(f => ({ ...f, isPublic: e.target.value === 'true' }))}>
                  <option value="true">Public</option>
                  <option value="false">Private (custom)</option>
                </select>
              </FormField>
            </div>

            {createMutation.error && (
              <div className="text-red-400 text-xs">{(createMutation.error as Error).message}</div>
            )}

            <button
              disabled={!form.code || !form.displayName || !form.basePricePkr || createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="btn-premium w-full"
            >
              {createMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : 'Create Plan'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PriceRow({ label, value, cycle }: { label: string; value: string; cycle?: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200 font-semibold">
        PKR {Number(value).toLocaleString()}
        {cycle && <span className="text-slate-500 font-normal text-xs ml-1">/{cycle}</span>}
      </span>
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
