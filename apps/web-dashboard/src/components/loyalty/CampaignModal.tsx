'use client';

import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Megaphone, Users, MessageSquare, Calendar } from 'lucide-react';

const campaignSchema = z.object({
  name: z.string().min(3, 'Campaign name must be at least 3 characters'),
  channel: z.enum(['whatsapp', 'sms', 'email']),
  segment_rules: z.object({
    type: z.enum(['all', 'high_value', 'inactive', 'new_customers']),
  }),
  message_template: z.string().min(10, 'Message template must be at least 10 characters'),
  scheduled_at: z.string().optional().nullable(),
});

type CampaignForm = z.infer<typeof campaignSchema>;

export default function CampaignModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors }, reset, watch } = useForm<CampaignForm>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      channel: 'whatsapp',
      segment_rules: { type: 'all' },
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        channel: 'whatsapp',
        segment_rules: { type: 'all' },
      });
    }
  }, [isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (data: CampaignForm) => apiClient.post('/loyalty/campaigns', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty', 'campaigns'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Marketing Campaign" size="lg">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="label">Campaign Name</label>
            <div className="relative">
              <Megaphone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input 
                {...register('name')} 
                className="input pl-10" 
                placeholder="Eid-ul-Adha Special Discount" 
              />
            </div>
            {errors.name && <p className="error-msg">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Channel</label>
              <select {...register('channel')} className="input capitalize">
                <option value="whatsapp">WhatsApp (Business API)</option>
                <option value="sms">SMS (Jazz/Telenor Gateway)</option>
                <option value="email">Email</option>
              </select>
            </div>
            <div>
              <label className="label">Target Segment</label>
              <div className="relative">
                <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <select {...register('segment_rules.type')} className="input pl-10 capitalize">
                  <option value="all">All Customers</option>
                  <option value="high_value">High Value (Top 10%)</option>
                  <option value="inactive">Inactive (&gt; 30 days)</option>
                  <option value="new_customers">New (Last 7 days)</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="label">Message Template</label>
            <div className="relative">
              <MessageSquare className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <textarea 
                {...register('message_template')} 
                className="input pl-10 min-h-[120px] py-2 resize-none" 
                placeholder="Dear {{customer_name}}, enjoy 20% off this Eid at Dine-OS! Use code EID20."
              />
            </div>
            <p className="mt-1 text-[10px] text-slate-500">
              Use variables like {"{{customer_name}}"}, {"{{loyalty_points}}"} to personalize.
            </p>
            {errors.message_template && <p className="error-msg">{errors.message_template.message}</p>}
          </div>

          <div>
            <label className="label">Schedule (Optional)</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input 
                {...register('scheduled_at')} 
                type="datetime-local" 
                className="input pl-10" 
              />
            </div>
            <p className="mt-1 text-[10px] text-slate-500">Leave blank to send immediately after approval.</p>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Scheduling...' : 'Launch Campaign'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
