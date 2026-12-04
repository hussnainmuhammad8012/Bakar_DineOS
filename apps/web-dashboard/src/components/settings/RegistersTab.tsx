'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Loader2, MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateRegisterSchema } from '@pos/validators/api/registers';
import type { z } from 'zod';

type RegisterFormData = z.infer<typeof CreateRegisterSchema>;

export default function RegistersTab() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingRegister, setEditingRegister] = useState<any>(null);

  const { data: registers, isLoading: isRegistersLoading } = useQuery({
    queryKey: ['registers'],
    queryFn: () => apiClient.get<{ data: any[] }>('/registers'),
  });

  const { data: outlets } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  const createRegister = useMutation({
    mutationFn: (data: RegisterFormData) => apiClient.post('/registers', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['registers'] });
      setIsAdding(false);
      reset();
    },
  });

  const updateRegister = useMutation({
    mutationFn: (data: RegisterFormData) => apiClient.patch(`/registers/${editingRegister.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['registers'] });
      setEditingRegister(null);
      reset();
    },
  });

  const deleteRegister = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/registers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['registers'] });
    },
  });

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(CreateRegisterSchema) as any,
    defaultValues: {
      starting_bill_number: 1,
    }
  });

  const onSubmit = (data: RegisterFormData) => {
    if (editingRegister) {
      updateRegister.mutate(data);
    } else {
      createRegister.mutate(data);
    }
  };

  const handleEdit = (reg: any) => {
    setEditingRegister(reg);
    setValue('name', reg.name);
    setValue('outlet_id', reg.outlet_id);
    setValue('starting_bill_number', reg.starting_bill_number);
  };

  if (isRegistersLoading) return <Loader2 className="h-6 w-6 animate-spin text-slate-500" />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-400">Manage your POS registers/devices.</p>
        <button 
          onClick={() => {
            setEditingRegister(null);
            reset();
            setIsAdding(true);
          }}
          className="btn btn-primary btn-sm flex items-center gap-2"
        >
          <Plus className="h-4 w-4" /> Add Register
        </button>
      </div>

      <div className="space-y-3">
        {registers?.data.map((reg) => (
          <div 
            key={reg.id}
            className="flex items-center gap-4 rounded-brand border border-slate-700/60 bg-slate-800/40 p-4"
          >
            <div className="h-10 w-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500">
              <MonitorSmartphone className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100">{reg.name}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                  Bill #{reg.current_bill_number}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Linked Device: {reg.device_id ? 'Yes' : 'None'}
              </p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => handleEdit(reg)}
                className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-white"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button 
                onClick={() => {
                  if (confirm(`Are you sure you want to delete ${reg.name}?`)) {
                    deleteRegister.mutate(reg.id);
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

      {registers?.data.length === 0 && (
        <div className="text-center py-12 rounded-brand border border-dashed border-slate-700">
          <p className="text-sm text-slate-500">No registers defined. Create one to assign to a POS device.</p>
        </div>
      )}

      <Modal
        isOpen={isAdding || !!editingRegister}
        onClose={() => {
          setIsAdding(false);
          reset();
        }}
        title="Create New Register"
      >
        <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Register Name</label>
            <input {...register('name')} className="input w-full" placeholder="e.g., Front Desk 01" />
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
          
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Starting Bill Number</label>
            <input 
              type="number" 
              {...register('starting_bill_number', { valueAsNumber: true })} 
              className="input w-full" 
            />
            {errors.starting_bill_number && <p className="mt-1 text-xs text-red-400">{errors.starting_bill_number.message}</p>}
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
              disabled={createRegister.isPending}
            >
              {createRegister.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Register'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
