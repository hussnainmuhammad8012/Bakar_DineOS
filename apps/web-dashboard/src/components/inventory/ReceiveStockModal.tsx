'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { X, PackagePlus, Info } from 'lucide-react';

interface ReceiveStockModalProps {
  item: any;
  outletId: string;
  onClose: () => void;
}

export default function ReceiveStockModal({ item, outletId, onClose }: ReceiveStockModalProps) {
  const qc = useQueryClient();
  const [qty, setQty] = useState(0);
  const [unitCost, setUnitCost] = useState(item.wavg_cost_per_base_unit || 0);
  const [notes, setNotes] = useState('');

  const mutation = useMutation({
    mutationFn: () => apiClient.post(`/inventory/items/${item.id}/receive`, {
      outlet_id: outletId,
      qty,
      unit_cost: unitCost,
      notes,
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
            <div className="rounded-full bg-brand-500/10 p-2 text-brand-400">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">Receive Stock</h3>
              <p className="text-xs text-slate-500">{item.display_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="card-body space-y-4 p-6">
          <div className="rounded-brand bg-slate-800/40 p-3 flex items-start gap-3 border border-slate-700/40">
            <Info className="h-4 w-4 text-slate-400 mt-0.5" />
            <div className="text-xs text-slate-400 space-y-1">
              <p>Current Stock: <span className="text-slate-200">{item.current_stock} {item.base_unit}</span></p>
              <p>Current WAC: <span className="text-slate-200">PKR {Number(item.wavg_cost_per_base_unit || 0).toFixed(2)}</span></p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400 uppercase tracking-wider">Quantity Received ({item.base_unit})</label>
            <input
              type="number"
              className="input w-full bg-slate-800/50 border-slate-700 text-slate-100 focus:border-brand-500/50"
              placeholder="0.00"
              autoFocus
              value={qty || ''}
              onChange={e => setQty(Number(e.target.value))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400 uppercase tracking-wider">Unit Cost (PKR per {item.base_unit})</label>
            <input
              type="number"
              className="input w-full bg-slate-800/50 border-slate-700 text-slate-100 focus:border-brand-500/50"
              placeholder="0.00"
              value={unitCost || ''}
              onChange={e => setUnitCost(Number(e.target.value))}
            />
            <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-widest font-semibold">
              <span className="text-slate-500">Total Purchase Value:</span>
              <span className="text-emerald-400">PKR {(qty * unitCost).toLocaleString()}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400 uppercase tracking-wider">Notes / Supplier Info</label>
            <textarea
              className="input h-20 w-full py-2 resize-none bg-slate-800/50 border-slate-700 text-slate-100 focus:border-brand-500/50"
              placeholder="e.g. Batch #452, Received from Metro"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="card-footer flex items-center justify-end gap-3 border-t border-slate-700/60 p-4 bg-slate-800/20">
          <button onClick={onClose} className="btn btn-ghost text-slate-400 hover:text-slate-200 hover:bg-slate-700/40">Cancel</button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || qty <= 0}
            className="btn btn-primary min-w-[120px] font-bold shadow-lg shadow-brand-500/20"
          >
            {mutation.isPending ? (
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                Receiving...
              </span>
            ) : 'Confirm Receipt'}
          </button>
        </div>
      </div>
    </div>
  );
}
