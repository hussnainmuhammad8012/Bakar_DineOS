'use client';
/**
 * D-014 — Tax Profile Management
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Percent, Plus, Save, Trash2, Pencil } from 'lucide-react';

interface TaxProfile {
  id: string;
  outlet_id: string;
  name: string;
  gst_pct: number;
  service_charge_pct: number;
  applies_to_order_types: string[];
  is_default: boolean;
}

export default function TaxPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<TaxProfile | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState({ name: '', gst_pct: 16, service_charge_pct: 0, applies_to_order_types: ['dine_in', 'takeaway', 'delivery'], is_default: false, outlet_id: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['tax', 'profiles'],
    queryFn: () => apiClient.get<{ data: TaxProfile[] }>('/tax'),
  });

  const create = useMutation({
    mutationFn: (body: any) => apiClient.post('/tax', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tax'] }); setIsAdding(false); },
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: any }) => apiClient.patch(`/tax/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tax'] }); setEditing(null); },
  });

  const profiles = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Tax Profiles</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Configure GST, service charges, and applicable order types.</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="btn btn-primary"><Plus className="h-4 w-4" /> Add Profile</button>
      </div>

      {(isAdding || editing) && (
        <div className="card card-body space-y-4">
          <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>{editing ? 'Edit' : 'New'} Tax Profile</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <input className="input" placeholder="Profile name" value={editing ? editing.name : form.name} onChange={e => editing ? setEditing({ ...editing, name: e.target.value }) : setForm({ ...form, name: e.target.value })} />
            <input className="input" placeholder="Outlet ID" value={editing ? editing.outlet_id : form.outlet_id} onChange={e => editing ? setEditing({ ...editing, outlet_id: e.target.value }) : setForm({ ...form, outlet_id: e.target.value })} />
            <div>
              <label className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>GST %</label>
              <input className="input" type="number" min={0} max={100} value={editing ? editing.gst_pct : form.gst_pct} onChange={e => editing ? setEditing({ ...editing, gst_pct: Number(e.target.value) }) : setForm({ ...form, gst_pct: Number(e.target.value) })} />
            </div>
            <div>
              <label className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Service Charge %</label>
              <input className="input" type="number" min={0} max={100} value={editing ? editing.service_charge_pct : form.service_charge_pct} onChange={e => editing ? setEditing({ ...editing, service_charge_pct: Number(e.target.value) }) : setForm({ ...form, service_charge_pct: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={editing ? editing.is_default : form.is_default} onChange={e => editing ? setEditing({ ...editing, is_default: e.target.checked }) : setForm({ ...form, is_default: e.target.checked })} />
            <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Default profile for outlet</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => editing ? update.mutate({ id: editing.id, body: { name: editing.name, gst_pct: editing.gst_pct, service_charge_pct: editing.service_charge_pct, is_default: editing.is_default } }) : create.mutate(form)}
              className="btn btn-primary"
            >
              <Save className="h-4 w-4" /> Save
            </button>
            <button onClick={() => { setIsAdding(false); setEditing(null); }} className="btn btn-ghost">Cancel</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-brand" />)
        ) : profiles.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>No tax profiles configured.</p>
        ) : (
          profiles.map(p => (
            <div key={p.id} className="card card-body flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>{p.name}</h3>
                  {p.is_default && <span className="badge badge-blue text-[10px]">DEFAULT</span>}
                </div>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Outlet: {p.outlet_id?.slice(0, 8)}</p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-1"><Percent className="h-3.5 w-3.5" style={{ color: 'var(--color-primary)' }} /> GST: {p.gst_pct}%</span>
                <span className="flex items-center gap-1"><Percent className="h-3.5 w-3.5" style={{ color: 'var(--color-warning)' }} /> SC: {p.service_charge_pct}%</span>
                <span style={{ color: 'var(--color-text-muted)' }}>{p.applies_to_order_types?.join(', ')}</span>
              </div>
              <button onClick={() => setEditing(p)} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Edit</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
