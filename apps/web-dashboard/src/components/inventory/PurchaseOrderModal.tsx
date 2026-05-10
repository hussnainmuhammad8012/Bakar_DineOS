'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { Plus, Trash2, Calculator, Calendar } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const poSchema = z.object({
  supplier_id: z.string().uuid('Please select a vendor'),
  expected_delivery_date: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(z.object({
    inventory_item_id: z.string().uuid('Select an item'),
    ordered_qty: z.coerce.number().min(0.01, 'Qty required'),
    unit_price_pkr: z.coerce.number().min(0),
  })).min(1, 'Add at least one item'),
});

type POForm = z.infer<typeof poSchema>;

export default function PurchaseOrderModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  
  const { data: vendors } = useQuery({
    queryKey: ['inventory', 'vendors'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/vendors'),
  });

  const { data: inventoryItems } = useQuery({
    queryKey: ['inventory', 'stock'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });

  const { register, control, handleSubmit, watch, setValue, formState: { errors } } = useForm<POForm>({
    resolver: zodResolver(poSchema),
    defaultValues: {
      items: [{ inventory_item_id: '', ordered_qty: 0, unit_price_pkr: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchItems = watch('items');
  const totalAmount = watchItems.reduce((acc, item) => acc + (item.ordered_qty * item.unit_price_pkr), 0);

  const mutation = useMutation({
    mutationFn: (data: any) => apiClient.post('/inventory/purchase-orders', {
      ...data,
      po_number: `PO-${Date.now().toString().slice(-6)}`,
      total_pkr: totalAmount,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'purchase-orders'] });
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Purchase Order" size="lg">
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Select Vendor</label>
            <select {...register('supplier_id')} className="input">
              <option value="">Choose a supplier...</option>
              {vendors?.data?.map(v => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            {errors.supplier_id && <p className="error-msg">{errors.supplier_id.message}</p>}
          </div>
          <div>
            <label className="label">Expected Delivery</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input {...register('expected_delivery_date')} type="date" className="input pl-10" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400">Order Items</h4>
            <button 
              type="button" 
              onClick={() => append({ inventory_item_id: '', ordered_qty: 0, unit_price_pkr: 0 })}
              className="btn btn-ghost btn-sm text-brand-400"
            >
              <Plus className="h-4 w-4 mr-1" /> Add Item
            </button>
          </div>

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-3 items-start">
                <div className="col-span-6">
                  <select {...register(`items.${index}.inventory_item_id`)} className="input text-sm">
                    <option value="">Select Raw Material...</option>
                    {inventoryItems?.data?.map(i => (
                      <option key={i.id} value={i.id}>{i.display_name} ({i.base_unit})</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <input 
                    {...register(`items.${index}.ordered_qty`)} 
                    type="number" 
                    placeholder="Qty" 
                    className="input text-sm" 
                  />
                </div>
                <div className="col-span-3">
                  <input 
                    {...register(`items.${index}.unit_price_pkr`)} 
                    type="number" 
                    placeholder="Price" 
                    className="input text-sm" 
                  />
                </div>
                <div className="col-span-1 pt-2">
                  <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-400 transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-slate-800/40 p-4 flex items-center justify-between border border-slate-700/60">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500">Estimated Total</p>
              <p className="text-xl font-bold text-white">PKR {totalAmount.toLocaleString()}</p>
            </div>
          </div>
          <div className="text-right">
             <label className="label">Internal Notes</label>
             <input {...register('notes')} className="input bg-transparent border-none p-0 text-sm focus:ring-0" placeholder="Add a note..." />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary min-w-[140px]" disabled={mutation.isPending}>
            {mutation.isPending ? 'Processing...' : 'Generate PO'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
