'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Loader2, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateOutletSchema } from '@pos/validators/api/outlets';
import type { z } from 'zod';

type OutletFormData = z.infer<typeof CreateOutletSchema>;

export default function OutletsTab() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<any>(null);

  const { data: outlets, isLoading: isOutletsLoading } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  const { data: brands } = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.get<{ data: any[] }>('/brands'),
  });

  const createOutlet = useMutation({
    mutationFn: (data: OutletFormData) => apiClient.post('/outlets', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outlets'] });
      setIsAdding(false);
      reset();
    },
  });

  const updateOutlet = useMutation({
    mutationFn: (data: OutletFormData) => apiClient.patch(`/outlets/${editingOutlet.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outlets'] });
      setEditingOutlet(null);
      reset();
    },
  });

  const deleteOutlet = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/outlets/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outlets'] });
    },
  });

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<OutletFormData>({
    resolver: zodResolver(CreateOutletSchema) as any,
    defaultValues: {
      kitchen_routing: 'printer',
    }
  });

  const onSubmit = (data: OutletFormData) => {
    if (editingOutlet) {
      updateOutlet.mutate(data);
    } else {
      createOutlet.mutate(data);
    }
  };

  const handleEdit = (outlet: any) => {
    setEditingOutlet(outlet);
    setValue('name', outlet.name);
    setValue('brand_id', outlet.brand_id);
    setValue('code', outlet.code);
    setValue('phone', outlet.phone || '');
    setValue('address_line1', outlet.address_line1);
    setValue('city', outlet.city);
    setValue('province', outlet.province);
  };

  if (isOutletsLoading) return <Loader2 className="h-6 w-6 animate-spin text-slate-500" />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-400">Manage your branch locations and outlets.</p>
        <button 
          onClick={() => {
            setEditingOutlet(null);
            reset();
            setIsAdding(true);
          }}
          className="btn btn-primary btn-sm flex items-center gap-2"
        >
          <Plus className="h-4 w-4" /> Add Outlet
        </button>
      </div>

      <div className="space-y-3">
        {outlets?.data.map((outlet) => (
          <div 
            key={outlet.id}
            className="flex items-center gap-4 rounded-brand border border-slate-700/60 bg-slate-800/40 p-4"
          >
            <div className="h-10 w-10 rounded-full bg-brand-500/10 flex items-center justify-center text-brand-500">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100">{outlet.name}</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-400 font-mono">
                  {outlet.code}
                </span>
              </div>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-xs text-slate-400 flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {outlet.city}, {outlet.province}
                </p>
                {outlet.phone && (
                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {outlet.phone}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => handleEdit(outlet)}
                className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-white"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button 
                onClick={() => {
                  if (confirm(`Are you sure you want to delete ${outlet.name}?`)) {
                    deleteOutlet.mutate(outlet.id);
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

      {outlets?.data.length === 0 && (
        <div className="text-center py-12 rounded-brand border border-dashed border-slate-700">
          <p className="text-sm text-slate-500">No outlets found. Add your first location to start selling.</p>
        </div>
      )}

      <Modal
        isOpen={isAdding || !!editingOutlet}
        onClose={() => {
          setIsAdding(false);
          reset();
        }}
        title="Create New Outlet"
      >
        <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Outlet Name</label>
              <input {...register('name')} className="input w-full" placeholder="e.g., Gulberg Branch" />
              {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Brand</label>
              <select {...register('brand_id')} className="input w-full">
                <option value="">Select a brand</option>
                {brands?.data.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              {errors.brand_id && <p className="mt-1 text-xs text-red-400">{errors.brand_id.message}</p>}
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Outlet Code</label>
              <input {...register('code')} className="input w-full" placeholder="e.g., LHR-01" />
              {errors.code && <p className="mt-1 text-xs text-red-400">{errors.code.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Phone</label>
              <input {...register('phone')} className="input w-full" placeholder="e.g., +92 300 1234567" />
              {errors.phone && <p className="mt-1 text-xs text-red-400">{errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Address Line 1</label>
            <input {...register('address_line1')} className="input w-full" placeholder="Street address" />
            {errors.address_line1 && <p className="mt-1 text-xs text-red-400">{errors.address_line1.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">City</label>
              <input {...register('city')} className="input w-full" placeholder="e.g., Lahore" />
              {errors.city && <p className="mt-1 text-xs text-red-400">{errors.city.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Province</label>
              <input {...register('province')} className="input w-full" placeholder="e.g., Punjab" />
              {errors.province && <p className="mt-1 text-xs text-red-400">{errors.province.message}</p>}
            </div>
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
              disabled={createOutlet.isPending}
            >
              {createOutlet.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Outlet'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
