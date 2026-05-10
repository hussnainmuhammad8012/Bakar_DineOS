'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Settings, Coins, ShieldCheck, Clock } from 'lucide-react';

const programSchema = z.object({
  name: z.string().min(3, 'Program name required'),
  points_per_pkr: z.coerce.number().min(0.0001),
  pkr_per_point: z.coerce.number().min(0.0001),
  min_redeem_points: z.coerce.number().min(1),
  expiry_days: z.coerce.number().optional().nullable(),
  is_active: z.boolean(),   // ← remove .default(true)
});

type ProgramForm = z.infer<typeof programSchema>;

export default function LoyaltyProgramModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();

  const { data: program } = useQuery({
    queryKey: ['loyalty', 'program'],
    queryFn: () => apiClient.get<{ data: any[] }>('/loyalty/programs').then(res => res.data[0]),
    enabled: isOpen,
  });

  const { register, handleSubmit, formState: { errors }, reset } = useForm<ProgramForm>({
    resolver: zodResolver(programSchema),
  });

  useEffect(() => {
    if (isOpen && program) {
      reset({
        name: program.name,
        points_per_pkr: Number(program.points_per_pkr),
        pkr_per_point: Number(program.pkr_per_point),
        min_redeem_points: Number(program.min_redeem_points),
        expiry_days: program.expiry_days,
        is_active: program.is_active,
      });
    } else if (isOpen) {
      reset({
        name: 'Standard Rewards',
        points_per_pkr: 1,
        pkr_per_point: 0.1,
        min_redeem_points: 100,
        expiry_days: 365,
        is_active: true,
      });
    }
  }, [isOpen, program, reset]);

  const mutation = useMutation({
    mutationFn: (data: ProgramForm) =>
      program?.id
        ? apiClient.patch(`/loyalty/programs/${program.id}`, data)
        : apiClient.post('/loyalty/programs', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty', 'program'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Loyalty Program Settings" size="md">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="label">Program Name</label>
            <div className="relative">
              <Settings className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input {...register('name')} className="input pl-10" placeholder="Main Loyalty Program" />
            </div>
            {errors.name && <p className="error-msg">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Points Earned (per PKR 1)</label>
              <div className="relative">
                <Coins className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input {...register('points_per_pkr')} type="number" step="0.0001" className="input pl-10" />
              </div>
              <p className="mt-1 text-[10px] text-slate-500">e.g. 1.0 = 1 point per 1 PKR</p>
            </div>
            <div>
              <label className="label">Point Value (PKR)</label>
              <div className="relative">
                <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input {...register('pkr_per_point')} type="number" step="0.0001" className="input pl-10" />
              </div>
              <p className="mt-1 text-[10px] text-slate-500">Value of 1 point during redemption.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Min. Redemption Points</label>
              <input {...register('min_redeem_points')} type="number" className="input" />
            </div>
            <div>
              <label className="label">Expiry Days</label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input {...register('expiry_days')} type="number" className="input pl-10" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-900/50 border border-slate-800">
            <input {...register('is_active')} type="checkbox" className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-brand-500 focus:ring-brand-500" />
            <span className="text-sm text-slate-300">Program is Active</span>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Program'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
