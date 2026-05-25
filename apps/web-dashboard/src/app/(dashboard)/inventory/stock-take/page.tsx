'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useOutletStore } from '@/store/outletStore';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

export default function StockTakePage() {
  const qc = useQueryClient();
  const { scope, getSelectedOutlet } = useOutletStore();
  const outletId = scope === 'all' ? '' : scope;

  const [countId, setCountId] = useState<string | null>(null);
  const [lines, setLines] = useState<{ inventory_item_id: string; counted_qty: number }[]>([]);
  const [itemId, setItemId] = useState('');
  const [countedQty, setCountedQty] = useState(0);

  const startMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ id: string }>('/inventory/stock-counts', { outlet_id: outletId }),
    onSuccess: (data) => {
      setCountId(data.id);
      setLines([]);
    },
  });

  const addLine = () => {
    if (!itemId || countedQty < 0) return;
    setLines((prev) => [
      ...prev.filter((l) => l.inventory_item_id !== itemId),
      { inventory_item_id: itemId, counted_qty: countedQty },
    ]);
    setItemId('');
    setCountedQty(0);
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!countId) throw new Error('No count');
      if (lines.length > 0) {
        await apiClient.post(`/inventory/stock-counts/${countId}/lines`, { lines });
      }
      await apiClient.post(`/inventory/stock-counts/${countId}/submit`, {});
      await apiClient.post(`/inventory/stock-counts/${countId}/approve`, {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'stock'] });
      setCountId(null);
      setLines([]);
    },
  });

  if (scope === 'all') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-white">Stock Take</h1>
        <p className="text-slate-400">Select a single outlet to run a blind stock count.</p>
        <Link href="/inventory" className="btn btn-outline text-slate-300">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Stock Take</h1>
        <p className="text-sm text-slate-500">
          Blind count at {getSelectedOutlet()?.name} — variances adjust branch stock on approval
        </p>
      </div>

      {!countId ? (
        <button
          className="btn btn-primary"
          disabled={startMutation.isPending}
          onClick={() => startMutation.mutate()}
        >
          <ClipboardList className="h-4 w-4" />
          {startMutation.isPending ? 'Starting...' : 'Start New Count'}
        </button>
      ) : (
        <div className="card border-slate-700/60 p-5 space-y-4">
          <p className="text-xs text-slate-500 font-mono">Count ID: {countId}</p>
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Inventory item UUID"
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
            />
            <input
              type="number"
              className="input w-28"
              placeholder="Qty"
              value={countedQty || ''}
              onChange={(e) => setCountedQty(Number(e.target.value))}
            />
            <button type="button" className="btn btn-outline" onClick={addLine}>
              Add
            </button>
          </div>
          {lines.length > 0 && (
            <ul className="text-sm text-slate-400 space-y-1">
              {lines.map((l) => (
                <li key={l.inventory_item_id}>
                  {l.inventory_item_id.slice(0, 8)}… → {l.counted_qty}
                </li>
              ))}
            </ul>
          )}
          <button
            className="btn btn-primary w-full"
            disabled={submitMutation.isPending || lines.length === 0}
            onClick={() => submitMutation.mutate()}
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitMutation.isPending ? 'Submitting...' : 'Submit & Approve Count'}
          </button>
        </div>
      )}
    </div>
  );
}
