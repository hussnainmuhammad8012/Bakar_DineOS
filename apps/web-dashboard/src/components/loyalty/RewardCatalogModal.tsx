'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Gift, Plus, Trash2, Tag, Coffee } from 'lucide-react';

const rewardSchema = z.object({
  rewards: z.array(z.object({
    id: z.string().optional(),
    name: z.string().min(3, 'Reward name required'),
    points_required: z.coerce.number().min(1),
    reward_type: z.enum(['free_item', 'discount', 'voucher']),
    reward_value: z.coerce.number().min(0).optional(),
    menu_item_id: z.string().optional().nullable(),
  })).min(1),
});

type RewardForm = z.infer<typeof rewardSchema>;

export default function RewardCatalogModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  
  const { data: rewardsData } = useQuery({
    queryKey: ['loyalty', 'rewards'],
    queryFn: () => apiClient.get<{ data: any[] }>('/loyalty/rewards'),
    enabled: isOpen,
  });

  const { data: menuItems } = useQuery({
    queryKey: ['menu', 'items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/menu/items'),
    enabled: isOpen,
  });

  const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm<RewardForm>({
    resolver: zodResolver(rewardSchema),
    defaultValues: {
      rewards: [{ name: '', points_required: 100, reward_type: 'discount', reward_value: 10 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'rewards',
  });

  const watchRewards = watch('rewards');

  useEffect(() => {
    if (isOpen && rewardsData?.data?.length) {
      reset({
        rewards: rewardsData.data.map(r => ({
          id: r.id,
          name: r.name,
          points_required: Number(r.pointsRequired),
          reward_type: r.rewardType as any,
          reward_value: Number(r.rewardValue),
          menu_item_id: r.menuItemId,
        })),
      });
    }
  }, [isOpen, rewardsData, reset]);

  const mutation = useMutation({
    mutationFn: (data: RewardForm) => apiClient.post('/loyalty/rewards/bulk', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty', 'rewards'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Rewards Catalog" size="xl">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Available Rewards</p>
            <button 
              type="button" 
              onClick={() => append({ name: '', points_required: 100, reward_type: 'discount', reward_value: 10 })}
              className="btn btn-ghost btn-sm text-brand-400"
            >
              <Plus className="h-4 w-4 mr-1" /> Add Reward
            </button>
          </div>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 scrollbar-thin">
            {fields.map((field, index) => (
              <div key={field.id} className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-4">
                <div className="grid grid-cols-12 gap-4 items-start">
                  <div className="col-span-5">
                    <label className="label">Reward Name</label>
                    <div className="relative">
                      <Gift className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                      <input {...register(`rewards.${index}.name`)} className="input pl-10" placeholder="Free Coffee" />
                    </div>
                  </div>
                  <div className="col-span-3">
                    <label className="label">Points Required</label>
                    <input {...register(`rewards.${index}.points_required`)} type="number" className="input" />
                  </div>
                  <div className="col-span-3">
                    <label className="label">Type</label>
                    <select {...register(`rewards.${index}.reward_type`)} className="input capitalize">
                      <option value="discount">Discount (%)</option>
                      <option value="free_item">Free Item</option>
                      <option value="voucher">Fixed Voucher (PKR)</option>
                    </select>
                  </div>
                  <div className="col-span-1 pt-7">
                    <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-400 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800/60">
                  {watchRewards[index]?.reward_type === 'free_item' ? (
                    <div>
                      <label className="label">Select Menu Item</label>
                      <div className="relative">
                        <Coffee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <select {...register(`rewards.${index}.menu_item_id`)} className="input pl-10">
                          <option value="">Choose item...</option>
                          {menuItems?.data?.map(i => (
                            <option key={i.id} value={i.id}>{i.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="label">
                        {watchRewards[index]?.reward_type === 'discount' ? 'Discount Percentage (%)' : 'Voucher Amount (PKR)'}
                      </label>
                      <div className="relative">
                        <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input {...register(`rewards.${index}.reward_value`)} type="number" className="input pl-10" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving Catalog...' : 'Update Catalog'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
