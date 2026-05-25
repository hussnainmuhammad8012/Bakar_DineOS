'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const itemSchema = z.object({
  display_name: z.string().min(2, 'Item name is required'),
  sku: z.string().optional().nullable(),
  kind: z.enum(['raw', 'semi_finished', 'retail', 'packaging']),  // ← remove .default()
  base_unit: z.enum(['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle']),
  stocking_unit: z.enum(['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle']),
  conversion_to_base: z.coerce.number().min(1),                   // ← remove .default(1)
  reorder_point: z.coerce.number().min(0),                        // ← remove .default(0)
  reorder_qty: z.coerce.number().min(0),                          // ← remove .default(0)
  wavg_cost_per_base_unit: z.coerce.number().min(0),              // ← remove .default(0)
  valuation_method: z.enum(['fifo', 'lifo', 'wac']),              // ← remove .default('wac')
});

type ItemForm = z.infer<typeof itemSchema>;

export default function InventoryItemModal({ isOpen, onClose, item }: { isOpen: boolean; onClose: () => void; item?: any }) {
  const qc = useQueryClient();
  const [conversions, setConversions] = useState<{ from_unit: string; ratio: number; to_unit: string }[]>([]);
  const { register, handleSubmit, formState: { errors }, watch, reset } = useForm<ItemForm>({
    resolver: zodResolver(itemSchema) as any,
  });

  const stockingUnit = watch('stocking_unit') || 'Unit';
  const baseUnit = watch('base_unit') || 'Unit';

  useEffect(() => {
    if (isOpen) {
      const defaults = {
        display_name: item?.display_name || '',
        sku: item?.sku || '',
        kind: item?.kind || 'raw',
        base_unit: item?.base_unit || 'kg',
        stocking_unit: item?.stocking_unit || 'kg',
        conversion_to_base: item?.conversion_to_base || 1,
        reorder_point: item?.reorder_point || 0,
        reorder_qty: item?.reorder_qty || 0,
        wavg_cost_per_base_unit: item?.wavg_cost_per_base_unit || 0,
        valuation_method: item?.valuation_method || 'wac',
      };
      reset(defaults as ItemForm);

      if (item?.custom_conversions?.conversions) {
        const list = Object.entries(item.custom_conversions.conversions).map(([from, rule]: [string, any]) => ({
          from_unit: from,
          ratio: rule.ratio,
          to_unit: rule.to_unit,
        }));
        setConversions(list);
      } else {
        setConversions([]);
      }
    }
  }, [item, isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (data: ItemForm) => {
      const conversionsMap: Record<string, { ratio: number; to_unit: string }> = {};
      conversions.forEach(c => {
        if (c.from_unit && c.ratio > 0 && c.to_unit) {
          conversionsMap[c.from_unit.toLowerCase()] = {
            ratio: c.ratio,
            to_unit: c.to_unit,
          };
        }
      });

      const payload = {
        ...data,
        custom_conversions: { conversions: conversionsMap },
      };

      return item?.id
        ? apiClient.patch(`/inventory/items/${item.id}`, payload)
        : apiClient.post('/inventory/items', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'stock'] });
      reset();
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={item ? 'Edit Inventory Item' : 'Add New Inventory Item'}>
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Item Name</label>
            <input {...register('display_name')} className="input" placeholder="Chicken Boneless" />
            {errors.display_name && <p className="error-msg">{errors.display_name.message}</p>}
          </div>
          <div>
            <label className="label">SKU / Code</label>
            <input {...register('sku')} className="input" placeholder="RAW-001" />
            {errors.sku && <p className="error-msg">{errors.sku.message}</p>}
          </div>
          <div>
            <label className="label">Classification</label>
            <select {...register('kind')} className="input">
              <option value="raw">Raw Material</option>
              <option value="semi_finished">Semi-Finished (Prepped)</option>
              <option value="retail">Retail Item</option>
              <option value="packaging">Packaging</option>
            </select>
            {errors.kind && <p className="error-msg">{errors.kind.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-slate-800/40 border border-slate-700/60">
          <div>
            <label className="label">Base Unit (Usage)</label>
            <select {...register('base_unit')} className="input capitalize">
              {['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle'].map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            {errors.base_unit && <p className="error-msg">{errors.base_unit.message}</p>}
          </div>
          <div>
            <label className="label">Stocking Unit (Purchase)</label>
            <select {...register('stocking_unit')} className="input capitalize">
              {['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle'].map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            {errors.stocking_unit && <p className="error-msg">{errors.stocking_unit.message}</p>}
          </div>
          <div>
            <label className="label">Conversion</label>
            <input {...register('conversion_to_base')} type="number" className="input" />
            <p className="mt-1 text-[10px] text-slate-500">1 {stockingUnit} = X {baseUnit}</p>
            {errors.conversion_to_base && <p className="error-msg">{errors.conversion_to_base.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Reorder Point ({baseUnit})</label>
            <input {...register('reorder_point')} type="number" step="0.01" className="input" />
            {errors.reorder_point && <p className="error-msg">{errors.reorder_point.message}</p>}
          </div>
          <div>
            <label className="label">Reorder Qty ({stockingUnit})</label>
            <input {...register('reorder_qty')} type="number" step="0.01" className="input" />
            {errors.reorder_qty && <p className="error-msg">{errors.reorder_qty.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Avg Cost (PKR / {baseUnit})</label>
            <input {...register('wavg_cost_per_base_unit')} type="number" step="0.01" className="input" />
            {errors.wavg_cost_per_base_unit && <p className="error-msg">{errors.wavg_cost_per_base_unit.message}</p>}
          </div>
          <div>
            <label className="label">Valuation Method</label>
            <select {...register('valuation_method')} className="input uppercase">
              <option value="wac">WAC (Avg Cost)</option>
              <option value="fifo">FIFO</option>
              <option value="lifo">LIFO</option>
            </select>
          </div>
        </div>

        {/* Custom Conversions Section */}
        <div className="p-4 rounded-xl bg-slate-800/20 border border-slate-700/40 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-200">Custom Conversion Rules</h4>
            <button
              type="button"
              onClick={() => setConversions([...conversions, { from_unit: '', ratio: 1, to_unit: baseUnit }])}
              className="text-xs font-semibold text-brand-400 hover:text-brand-300"
            >
              + Add Rule
            </button>
          </div>
          
          {conversions.length === 0 ? (
            <p className="text-[11px] text-slate-500 italic">No custom units defined (e.g. "1 slice = 20 g")</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {conversions.map((rule, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0">1</span>
                  <input
                    className="input py-1 px-2 text-xs w-24"
                    placeholder="e.g. slice"
                    value={rule.from_unit}
                    onChange={(e) => {
                      const list = [...conversions];
                      list[idx] = { ...list[idx]!, from_unit: e.target.value };
                      setConversions(list);
                    }}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">=</span>
                  <input
                    type="number"
                    step="any"
                    className="input py-1 px-2 text-xs w-20"
                    placeholder="e.g. 0.02"
                    value={rule.ratio}
                    onChange={(e) => {
                      const list = [...conversions];
                      list[idx] = { ...list[idx]!, ratio: parseFloat(e.target.value) || 0 };
                      setConversions(list);
                    }}
                  />
                  <select
                    className="input py-1 px-2 text-xs w-24 capitalize"
                    value={rule.to_unit}
                    onChange={(e) => {
                      const list = [...conversions];
                      list[idx] = { ...list[idx]!, to_unit: e.target.value };
                      setConversions(list);
                    }}
                  >
                    {['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'bag', 'bottle'].map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setConversions(conversions.filter((_, i) => i !== idx))}
                    className="text-xs text-rose-500 hover:text-rose-400 font-bold px-1"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : item ? 'Update Item' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
