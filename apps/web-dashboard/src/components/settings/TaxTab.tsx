'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Loader2, Percent } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateTaxProfileSchema } from '@pos/validators/api/tax';
import type { z } from 'zod';

type TaxFormData = z.infer<typeof CreateTaxProfileSchema>;

export default function TaxTab() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingProfile, setEditingProfile] = useState<any>(null);

  const { data: taxProfiles, isLoading: isTaxLoading } = useQuery({
    queryKey: ['tax-profiles'],
    queryFn: () => apiClient.get<{ data: any[] }>('/tax'),
  });

  const { data: outlets } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  const createTaxProfile = useMutation({
    mutationFn: (data: TaxFormData) => apiClient.post('/tax', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tax-profiles'] });
      setIsAdding(false);
      reset();
    },
  });

  const updateTaxProfile = useMutation({
    mutationFn: (data: TaxFormData) => apiClient.patch(`/tax/${editingProfile.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tax-profiles'] });
      setEditingProfile(null);
      reset();
    },
  });

  const deleteTaxProfile = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/tax/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tax-profiles'] });
    },
  });

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<TaxFormData>({
    resolver: zodResolver(CreateTaxProfileSchema) as any,
    defaultValues: {
      gst_pct: 0,
      service_charge_pct: 0,
      applies_to_order_types: ['dine_in', 'takeaway', 'delivery'],
      is_default: false,
    }
  });

  const onSubmit = (data: TaxFormData) => {
    if (editingProfile) {
      updateTaxProfile.mutate(data);
    } else {
      createTaxProfile.mutate(data);
    }
  };

  const handleEdit = (profile: any) => {
    setEditingProfile(profile);
    setValue('name', profile.name);
    setValue('outlet_id', profile.outlet_id);
    setValue('gst_pct', Number(profile.gst_pct));
    setValue('service_charge_pct', Number(profile.service_charge_pct));
    setValue('is_default', profile.is_default);
  };

  if (isTaxLoading) return <Loader2 className="h-6 w-6 animate-spin text-slate-500" />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-400">Manage tax profiles and service charges.</p>
        <button 
          onClick={() => {
            setEditingProfile(null);
            reset();
            setIsAdding(true);
          }}
          className="btn btn-primary btn-sm flex items-center gap-2"
        >
          <Plus className="h-4 w-4" /> Add Tax Profile
        </button>
      </div>

      <div className="space-y-3">
        {taxProfiles?.data.map((profile) => (
          <div 
            key={profile.id}
            className="flex items-center gap-4 rounded-brand border border-slate-700/60 bg-slate-800/40 p-4"
          >
            <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Percent className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100">{profile.name}</h3>
                {profile.is_default && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 uppercase font-bold tracking-wider">
                    Default
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                GST: {profile.gst_pct}% | Service Charge: {profile.service_charge_pct}%
              </p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => handleEdit(profile)}
                className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-white"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button 
                onClick={() => {
                  if (confirm(`Are you sure you want to delete ${profile.name}?`)) {
                    deleteTaxProfile.mutate(profile.id);
                  }
                }}
                className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {taxProfiles?.data.length === 0 && (
        <div className="text-center py-12 rounded-brand border border-dashed border-slate-700">
          <p className="text-sm text-slate-500">No tax profiles defined. Create one to apply taxes to orders.</p>
        </div>
      )}

      <Modal
        isOpen={isAdding || !!editingProfile}
        onClose={() => {
          setIsAdding(false);
          reset();
        }}
        title="Create Tax Profile"
      >
        <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Profile Name</label>
            <input {...register('name')} className="input w-full" placeholder="e.g., Standard Punjab GST" />
            {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Outlet</label>
            <select {...register('outlet_id')} className="input w-full">
              <option value="">Select an outlet</option>
              {outlets?.data.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
            {errors.outlet_id && <p className="mt-1 text-xs text-red-400">{errors.outlet_id.message}</p>}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">GST Percentage (%)</label>
              <input 
                type="number" 
                step="0.01" 
                {...register('gst_pct', { valueAsNumber: true })} 
                className="input w-full" 
                placeholder="16" 
              />
              {errors.gst_pct && <p className="mt-1 text-xs text-red-400">{errors.gst_pct.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Service Charge (%)</label>
              <input 
                type="number" 
                step="0.01" 
                {...register('service_charge_pct', { valueAsNumber: true })} 
                className="input w-full" 
                placeholder="5" 
              />
              {errors.service_charge_pct && <p className="mt-1 text-xs text-red-400">{errors.service_charge_pct.message}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input 
              type="checkbox" 
              id="is_default"
              {...register('is_default')} 
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-brand-500 focus:ring-brand-500 focus:ring-offset-slate-900" 
            />
            <label htmlFor="is_default" className="text-sm font-medium text-slate-300">
              Set as default tax profile for this outlet
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-700/60">
            <button 
              type="button" 
              onClick={() => {
                setIsAdding(false);
                reset();
              }}
              className="btn btn-ghost"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={createTaxProfile.isPending}
            >
              {createTaxProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
