'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useOutletStore } from '@/store/outletStore';
import { AlertTriangle, Trash2 } from 'lucide-react';
import Link from 'next/link';

const CATEGORIES = [
  { value: 'damage', label: 'Damage' },
  { value: 'waste', label: 'Waste' },
  { value: 'spoilage', label: 'Spoilage' },
  { value: 'other', label: 'Other' },
] as const;

export default function WasteDamagePage() {
  const qc = useQueryClient();
  const { scope, getSelectedOutlet } = useOutletStore();
  const outletId = scope === 'all' ? '' : scope;

  const [inventoryItemId, setInventoryItemId] = useState('');
  const [qty, setQty] = useState(0);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['value']>('waste');
  const [reason, setReason] = useState('');

  const { data: itemsData } = useQuery({
    queryKey: ['inventory', 'stock', outletId],
    queryFn: () => apiClient.get<{ data: any[] }>(`/inventory/items?outlet_id=${outletId}`),
    enabled: !!outletId,
  });

  const { data: wasteData, isLoading } = useQuery({
    queryKey: ['inventory', 'waste', outletId],
    queryFn: () => apiClient.get<{ data: any[] }>(`/inventory/waste?outlet_id=${outletId}`),
    enabled: !!outletId,
  });

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post('/inventory/waste', {
        outlet_id: outletId,
        inventory_item_id: inventoryItemId,
        qty,
        category,
        reason,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'waste', outletId] });
      qc.invalidateQueries({ queryKey: ['inventory', 'stock', outletId] });
      setInventoryItemId('');
      setQty(0);
      setReason('');
    },
  });

  const items = itemsData?.data ?? [];
  const logs = wasteData?.data ?? [];

  if (scope === 'all') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-white">Waste & Damage</h1>
        <p className="text-slate-400">Select a single outlet from the picker to record waste or damage.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Waste & Damage</h1>
          <p className="text-sm text-slate-500">
            Record at {getSelectedOutlet()?.name} — linked to inventory movements
          </p>
        </div>
        <Link href="/inventory" className="btn btn-outline border-slate-700/60 text-slate-300">
          Back
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card border-slate-700/60 bg-slate-900/40 p-5 space-y-4">
          <h2 className="font-semibold text-slate-200 flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-amber-400" /> Record Event
          </h2>
          <select
            className="input w-full bg-slate-800/50"
            value={inventoryItemId}
            onChange={(e) => setInventoryItemId(e.target.value)}
          >
            <option value="">Select item...</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.display_name} (on hand: {i.current_stock})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 uppercase">Quantity</label>
              <input
                type="number"
                className="input w-full mt-1"
                value={qty || ''}
                onChange={(e) => setQty(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 uppercase">Category</label>
              <select
                className="input w-full mt-1"
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 uppercase">Justification / notes</label>
            <textarea
              className="input w-full mt-1 h-24 resize-none"
              placeholder="Explain cause: broken packaging, expired batch, etc."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <button
            className="btn btn-primary w-full"
            disabled={!inventoryItemId || qty <= 0 || !reason.trim() || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Saving...' : 'Record & Deduct Stock'}
          </button>
        </div>

        <div className="card border-slate-700/60 bg-slate-900/40 overflow-hidden">
          <div className="p-4 border-b border-slate-700/60">
            <h2 className="font-semibold text-slate-200">Timeline</h2>
          </div>
          <div className="max-h-[520px] overflow-y-auto divide-y divide-white/5">
            {isLoading ? (
              <p className="p-6 text-center text-slate-500">Loading...</p>
            ) : logs.length === 0 ? (
              <p className="p-6 text-center text-slate-500">No records yet.</p>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-200">{log.item_name}</p>
                      <p className="text-xs text-slate-500 capitalize">{log.category}</p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.occurred_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-red-400/90 mt-1">
                    −{Number(log.qty).toLocaleString()} {log.base_unit}
                    {log.cost_pkr ? ` · PKR ${Number(log.cost_pkr).toLocaleString()}` : ''}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{log.reason}</p>
                    {log.recorded_by_name && (
                      <p className="text-[10px] text-slate-600 mt-1">By {log.recorded_by_name}</p>
                    )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
