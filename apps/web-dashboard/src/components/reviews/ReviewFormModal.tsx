'use client';

import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { FileText, Plus, Trash2, HelpCircle } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(3, 'Form name required'),
  is_active: z.boolean(),   // ← remove .default(true)
  questions: z.array(z.object({
    text: z.string().min(5, 'Question text required'),
    type: z.enum(['rating', 'text', 'yes_no']),
    required: z.boolean(),  // ← remove .default(true)
  })).min(1, 'At least one question required'),
});

type FormValues = z.infer<typeof formSchema>;

export default function ReviewFormModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();

  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: 'Order Feedback',
      is_active: true,
      questions: [{ text: 'How was the food quality?', type: 'rating', required: true }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'questions',
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        name: 'Order Feedback',
        is_active: true,
        questions: [{ text: 'How was the food quality?', type: 'rating', required: true }],
      });
    }
  }, [isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (data: FormValues) => apiClient.post('/reviews/forms', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews', 'forms'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Feedback Form" size="lg">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-3">
              <label className="label">Form Name</label>
              <div className="relative">
                <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input {...register('name')} className="input pl-10" placeholder="e.g. Dine-In Experience" />
              </div>
              {errors.name && <p className="error-msg">{errors.name.message}</p>}
            </div>
            <div>
              <label className="label">Status</label>
              <select {...register('is_active')} className="input">
                <option value="true">Active</option>
                <option value="false">Draft</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Questions</p>
              <button
                type="button"
                onClick={() => append({ text: '', type: 'rating', required: true })}
                className="btn btn-ghost btn-sm text-brand-400"
              >
                <Plus className="h-4 w-4 mr-1" /> Add Question
              </button>
            </div>

            <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin">
              {fields.map((field, index) => (
                <div key={field.id} className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <div className="relative">
                        <HelpCircle className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                        <textarea
                          {...register(`questions.${index}.text`)}
                          className="input pl-10 min-h-[60px] py-2 resize-none"
                          placeholder="What would you like to ask?"
                        />
                      </div>
                      {errors.questions?.[index]?.text && (
                        <p className="error-msg">{errors.questions[index].text.message}</p>
                      )}
                    </div>
                    <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-400 pt-2">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-1">
                      <label className="label">Answer Type</label>
                      <select {...register(`questions.${index}.type`)} className="input">
                        <option value="rating">1-5 Star Rating</option>
                        <option value="yes_no">Yes / No</option>
                        <option value="text">Free Text</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2 pt-6">
                      <input
                        type="checkbox"
                        {...register(`questions.${index}.required`)}
                        className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-brand-500"
                      />
                      <span className="text-xs text-slate-400">Required</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving Form...' : 'Create Form'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
