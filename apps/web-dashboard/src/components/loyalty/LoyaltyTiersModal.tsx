'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Trophy, Plus, Trash2, Zap } from 'lucide-react';

const tierSchema = z.object({
  tiers: z.array(z.object({
    id: z.string().optional(),
    name: z.string().min(2, 'Tier name required'),
    min_points: z.coerce.number().min(0),
    multiplier: z.coerce.number().min(1),   // ← remove .default(1)
  })).min(1),
});

type TierForm = z.infer<typeof tierSchema>;

export default function LoyaltyTiersModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();

  const { data: tiersData } = useQuery({
    queryKey: ['loyalty', 'tiers'],
    queryFn: () => apiClient.get<{ data: any[] }>('/loyalty/tiers'),
    enabled: isOpen,
  });

  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<TierForm>({
    resolver: zodResolver(tierSchema),
    defaultValues: {
      tiers: [{ name: 'Silver', min_points: 0, multiplier: 1 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'tiers',
  });

  useEffect(() => {
    if (isOpen && tiersData?.data?.length) {
      reset({
        tiers: tiersData.data.map(t => ({
          id: t.id,
          name: t.name,
          min_points: Number(t.minPoints),
          multiplier: Number(t.multiplier),
        })),
      });
    }
  }, [isOpen, tiersData, reset]);

  const mutation = useMutation({
    mutationFn: (data: TierForm) => apiClient.post('/loyalty/tiers/bulk', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty', 'tiers'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Manage Loyalty Tiers" size="lg">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Tier Configuration</p>
            <button
              type="button"
              onClick={() => append({ name: '', min_points: 0, multiplier: 1 })}
              className="btn btn-ghost btn-sm text-brand-400"
            >
              <Plus className="h-4 w-4 mr-1" /> Add Tier
            </button>
          </div>

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-3 items-end p-3 rounded-lg bg-slate-900/40 border border-slate-800">
                <div className="col-span-5">
                  <label className="label">Tier Name</label>
                  <div className="relative">
                    <Trophy className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input {...register(`tiers.${index}.name`)} className="input pl-10" placeholder="Gold" />
                  </div>
                </div>
                <div className="col-span-3">
                  <label className="label">Min. Points</label>
                  <input {...register(`tiers.${index}.min_points`)} type="number" className="input" />
                </div>
                <div className="col-span-3">
                  <label className="label">Multiplier (x)</label>
                  <div className="relative">
                    <Zap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input {...register(`tiers.${index}.multiplier`)} type="number" step="0.1" className="input pl-10" />
                  </div>
                </div>
                <div className="col-span-1 pb-2">
                  <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-400 transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Tiers'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
