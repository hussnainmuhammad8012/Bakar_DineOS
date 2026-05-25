'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { X, Scale, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface StockAdjustmentModalProps {
  item: any;
  outletId: string;
  onClose: () => void;
}

export default function StockAdjustmentModal({ item, outletId, onClose }: StockAdjustmentModalProps) {
  const qc = useQueryClient();
  const [qty, setQty] = useState(0);
  const [kind, setKind] = useState('adjustment');
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => apiClient.post(`/inventory/items/${item.id}/adjust`, {
      outlet_id: outletId,
      qty,
      kind: kind === 'recount' ? 'adjustment' : kind,
      reason,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'stock'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="card w-full max-w-md shadow-2xl bg-slate-900 border-slate-700/60">
        <div className="card-header border-b border-slate-700/60 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-amber-500/10 p-2 text-amber-400">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">Stock Adjustment</h3>
              <p className="text-xs text-slate-500">{item.display_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="card-body space-y-4 p-6">
          <div className="grid grid-cols-3 gap-2">
            {['adjustment', 'waste', 'recount'].map(k => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={clsx(
                  'rounded-brand border py-2 text-[10px] font-bold uppercase tracking-wider transition-all',
                  kind === k ? 'border-amber-500/50 bg-amber-500/10 text-amber-400' : 'border-slate-700 bg-slate-800/40 text-slate-500 hover:border-slate-600'
                )}
              >
                {k}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400 uppercase tracking-wider">Adjustment Quantity ({item.base_unit})</label>
            <div className="relative">
              <input
                type="number"
                className="input w-full bg-slate-800/50 border-slate-700 text-slate-100 focus:border-amber-500/50 pl-10"
                placeholder="0.00"
                autoFocus
                value={qty || ''}
                onChange={e => setQty(Number(e.target.value))}
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-500">
                {qty >= 0 ? '+' : ''}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-slate-500 italic">Use negative values for stock reduction (e.g. -5)</p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400 uppercase tracking-wider">Reason</label>
            <textarea
              className="input h-20 w-full py-2 resize-none bg-slate-800/50 border-slate-700 text-slate-100 focus:border-amber-500/50"
              placeholder="e.g. Expired batch, Spillage, Physical count mismatch"
              value={reason}
              onChange={e => setReason(e.target.value)}
            />
          </div>

          {Math.abs(qty) > 10 && (
            <div className="flex items-start gap-2 rounded-brand bg-red-500/10 p-3 border border-red-500/20">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-red-300 leading-relaxed">
                Large adjustment detected. This action will be logged for audit and may affect your food cost reports.
              </p>
            </div>
          )}
        </div>

        <div className="card-footer flex items-center justify-end gap-3 border-t border-slate-700/60 p-4 bg-slate-800/20">
          <button onClick={onClose} className="btn btn-ghost text-slate-400 hover:text-slate-200 hover:bg-slate-700/40">Cancel</button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || qty === 0 || !reason}
            className={clsx(
              'btn min-w-[120px] font-bold shadow-lg transition-all',
              qty > 0 ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20' : 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-500/20'
            )}
          >
            {mutation.isPending ? 'Updating...' : 'Post Adjustment'}
          </button>
        </div>
      </div>
    </div>
  );
}
