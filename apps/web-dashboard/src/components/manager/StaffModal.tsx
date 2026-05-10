'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const staffSchema = z.object({
  full_name: z.string().min(3, 'Full name is required'),
  display_name: z.string().min(2, 'Display name is required'),
  phone: z.string().regex(/^03\d{9}$/, 'Invalid Pakistani phone number (e.g. 03001234567)'),
  role_keys: z.array(z.string()).min(1, 'Select at least one role'),
  outlet_ids: z.array(z.string()).min(1, 'Select at least one outlet'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type StaffForm = z.infer<typeof staffSchema>;

export default function StaffModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: outletsData } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<StaffForm>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      role_keys: [],
      outlet_ids: [],
    },
  });

  const selectedRoles = watch('role_keys');
  const selectedOutlets = watch('outlet_ids');

  const createStaff = useMutation({
    mutationFn: (data: StaffForm) => apiClient.post('/users', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      reset();
      onClose();
    },
  });

  const toggleRole = (role: string) => {
    const current = selectedRoles || [];
    if (current.includes(role)) {
      setValue('role_keys', current.filter(r => r !== role));
    } else {
      setValue('role_keys', [...current, role]);
    }
  };

  const toggleOutlet = (id: string) => {
    const current = selectedOutlets || [];
    if (current.includes(id)) {
      setValue('outlet_ids', current.filter(o => o !== id));
    } else {
      setValue('outlet_ids', [...current, id]);
    }
  };

  const roles = ['manager', 'cashier', 'waiter', 'kitchen', 'delivery'];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Staff member">
      <form onSubmit={handleSubmit(data => createStaff.mutate(data))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Full Name</label>
            <input {...register('full_name')} className="input" placeholder="e.g. Ahmed Khan" />
            {errors.full_name && <p className="error-msg">{errors.full_name.message}</p>}
          </div>
          <div>
            <label className="label">Display Name (Login)</label>
            <input {...register('display_name')} className="input" placeholder="e.g. ahmed_k" />
            {errors.display_name && <p className="error-msg">{errors.display_name.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Phone Number</label>
            <input {...register('phone')} className="input" placeholder="03001234567" />
            {errors.phone && <p className="error-msg">{errors.phone.message}</p>}
          </div>
          <div>
            <label className="label">Login Password</label>
            <input {...register('password')} type="password" className="input" placeholder="••••••" />
            {errors.password && <p className="error-msg">{errors.password.message}</p>}
          </div>
        </div>

        <div>
          <label className="label">Assigned Roles</label>
          <div className="flex flex-wrap gap-2">
            {roles.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => toggleRole(r)}
                className={`btn btn-sm capitalize ${selectedRoles?.includes(r) ? 'btn-primary' : 'btn-outline'}`}
              >
                {r}
              </button>
            ))}
          </div>
          {errors.role_keys && <p className="error-msg">{errors.role_keys.message}</p>}
        </div>

        <div>
          <label className="label">Access to Outlets</label>
          <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-2 scrollbar-thin">
            {outletsData?.data.map((o: any) => (
              <button
                key={o.id}
                type="button"
                onClick={() => toggleOutlet(o.id)}
                className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-colors ${
                  selectedOutlets?.includes(o.id) ? 'border-brand-500 bg-brand-500/10 text-brand-400' : 'border-slate-700 bg-slate-900/50 text-slate-400'
                }`}
              >
                <div className={`h-1.5 w-1.5 rounded-full ${selectedOutlets?.includes(o.id) ? 'bg-brand-500' : 'bg-slate-700'}`} />
                {o.name}
              </button>
            ))}
          </div>
          {errors.outlet_ids && <p className="error-msg">{errors.outlet_ids.message}</p>}
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={createStaff.isPending}>
            {createStaff.isPending ? 'Creating...' : 'Create Staff Member'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
