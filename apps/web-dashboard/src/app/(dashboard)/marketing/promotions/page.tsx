'use client';
/**
 * D-009 — Promotions & Campaigns UI
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Tag, Trash2, Percent, Coins, Gift } from 'lucide-react';

interface DiscountRule {
  id: string;
  name: string;
  discount_type: 'percentage' | 'fixed' | 'bogo';
  value: number;
  applies_to_order_types: string[];
  requires_manager_pin: boolean;
  max_uses_per_day: string | null;
  is_active: boolean;
  created_at: string;
}

export default function PromotionsPage() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState<{ name: string; discount_type: 'percentage' | 'fixed' | 'bogo'; value: number; applies_to_order_types: string[]; requires_manager_pin: boolean; max_uses_per_day: string }>({ name: '', discount_type: 'percentage', value: 0, applies_to_order_types: ['dine_in','takeaway','delivery'], requires_manager_pin: false, max_uses_per_day: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['promotions'],
    queryFn: () => apiClient.get<{ data: DiscountRule[] }>('/promotions'),
  });

  const create = useMutation({
    mutationFn: (body: any) => apiClient.post('/promotions', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['promotions'] }); setIsAdding(false); setForm({ name: '', discount_type: 'percentage', value: 0, applies_to_order_types: ['dine_in','takeaway','delivery'], requires_manager_pin: false, max_uses_per_day: '' }); },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/promotions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['promotions'] }),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => apiClient.patch(`/promotions/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['promotions'] }),
  });

  const rules = data?.data ?? [];

  function getTypeLabel(type: string, value: number) {
    if (type === 'percentage') return `${value}% Off`;
    if (type === 'fixed') return `Rs ${value} Off`;
    if (type === 'bogo') return 'Buy 1 Get 1';
    return '';
  }

  function getTypeIcon(type: string) {
    if (type === 'percentage') return <Percent className="h-4 w-4" />;
    if (type === 'fixed') return <Coins className="h-4 w-4" />;
    return <Gift className="h-4 w-4" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Promotions & Campaigns</h1>
          <p className="text-sm text-slate-500">Manage discount rules and promotional campaigns.</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="btn btn-primary"><Plus className="h-4 w-4" /> New Discount Rule</button>
      </div>

      <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <Tag className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Active Rules</p>
            <p className="text-2xl font-bold text-white">{rules.filter(r => r.is_active).length}</p>
          </div>
        </div>
      </div>

      {isAdding && (
        <div className="card card-body space-y-4 border-slate-700/40 bg-slate-900/40">
          <h3 className="font-semibold text-white">New Discount Rule</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <input className="input" placeholder="Rule Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            <select className="input" value={form.discount_type} onChange={e => setForm({ ...form, discount_type: e.target.value as any })}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (Rs)</option>
              <option value="bogo">Buy 1 Get 1</option>
            </select>
            {form.discount_type !== 'bogo' && (
              <input className="input" type="number" placeholder="Value" value={form.value || ''} onChange={e => setForm({ ...form, value: Number(e.target.value) })} />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <input className="input" placeholder="Max uses per day (optional)" value={form.max_uses_per_day} onChange={e => setForm({ ...form, max_uses_per_day: e.target.value })} />
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={form.requires_manager_pin} onChange={e => setForm({ ...form, requires_manager_pin: e.target.checked })} /> Requires manager PIN
            </label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => create.mutate({ name: form.name, discount_type: form.discount_type, value: form.value, applies_to_order_types: form.applies_to_order_types, requires_manager_pin: form.requires_manager_pin, max_uses_per_day: form.max_uses_per_day || undefined })} className="btn btn-primary">Save</button>
            <button onClick={() => setIsAdding(false)} className="btn btn-ghost text-slate-400">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <p className="text-slate-500 col-span-full">Loading...</p>
        ) : rules.length === 0 ? (
          <p className="text-slate-500 col-span-full">No discount rules found.</p>
        ) : (
          rules.map(r => (
            <div key={r.id} className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md" style={{ opacity: r.is_active ? 1 : 0.6 }}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-semibold">{r.name}</h3>
                  <div className="mt-2 flex items-center gap-2 text-blue-400 font-bold">
                    {getTypeIcon(r.discount_type)}
                    {getTypeLabel(r.discount_type, r.value)}
                  </div>
                </div>
                <button onClick={() => toggleActive.mutate({ id: r.id, is_active: !r.is_active })} className={r.is_active ? 'badge badge-green text-[10px]' : 'badge badge-slate text-[10px]'}>
                  {r.is_active ? 'Active' : 'Inactive'}
                </button>
              </div>
              <div className="mt-3 text-xs text-slate-400 flex flex-col gap-1">
                <span>Applies to: {r.applies_to_order_types?.join(', ') ?? 'all'}</span>
                {r.requires_manager_pin && <span className="text-amber-400">Requires manager PIN</span>}
                {r.max_uses_per_day && <span>Max {r.max_uses_per_day}/day</span>}
              </div>
              <div className="mt-4 flex justify-end">
                <button onClick={() => remove.mutate(r.id)} className="btn btn-ghost btn-icon btn-sm"><Trash2 className="h-3.5 w-3.5 text-red-400" /></button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
