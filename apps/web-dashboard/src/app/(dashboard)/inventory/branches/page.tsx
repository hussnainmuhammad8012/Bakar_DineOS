'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useOutletStore } from '@/store/outletStore';
import {
  Building2, Search, Package, CheckCircle2, PlusCircle,
  AlertTriangle, ChevronRight, Info
} from 'lucide-react';
import Link from 'next/link';
import { clsx } from 'clsx';

export default function BranchAssignmentPage() {
  const qc = useQueryClient();
  const { scope, outlets, setScope, getSelectedOutlet } = useOutletStore();
  const outletId = scope === 'all' ? '' : scope;
  const selectedOutlet = getSelectedOutlet();

  const [search, setSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [openingQty, setOpeningQty] = useState<string>('');
  const [unitCost, setUnitCost] = useState<string>('');
  const [success, setSuccess] = useState(false);

  const { data: catalogData } = useQuery({
    queryKey: ['inventory', 'catalog'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });

  const { data: assignedData, isLoading: assignedLoading } = useQuery({
    queryKey: ['inventory', 'assignments', outletId],
    queryFn: () =>
      apiClient.get<{ data: any[] }>(`/inventory/assignments?outlet_id=${outletId}`),
    enabled: !!outletId,
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/inventory/assignments', {
        outlet_id: outletId,
        inventory_item_id: selectedItemId,
        opening_qty: openingQty ? Number(openingQty) : undefined,
        unit_cost: openingQty && unitCost ? Number(unitCost) : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'assignments', outletId] });
      qc.invalidateQueries({ queryKey: ['inventory', 'stock'] });
      setSelectedItemId('');
      setOpeningQty('');
      setUnitCost('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    },
  });

  const catalog = catalogData?.data ?? [];
  const assigned = assignedData?.data ?? [];
  const assignedIds = new Set(assigned.map((a: any) => a.inventory_item_id));

  const unassigned = useMemo(
    () =>
      catalog
        .filter((i) => !assignedIds.has(i.id))
        .filter(
          (i) =>
            i.display_name?.toLowerCase().includes(search.toLowerCase()) ||
            i.sku?.toLowerCase().includes(search.toLowerCase()),
        ),
    [catalog, assignedIds, search],
  );

  const selectedItem = catalog.find((i) => i.id === selectedItemId);

  // ── No branch selected ─────────────────────────────────────────────────────
  if (scope === 'all') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Branch Assignment</h1>
            <p className="text-sm text-slate-500">Assign inventory items to a specific branch</p>
          </div>
          <Link href="/inventory" className="btn btn-outline border-slate-700/60 text-slate-300">
            ← Inventory
          </Link>
        </div>

        <div className="card border border-brand-500/30 bg-slate-900/60 overflow-hidden relative">
          <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-brand-400 to-brand-600" />
          <div className="p-8 flex flex-col items-center text-center gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-400">
              <Building2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Select a Branch First</h2>
              <p className="text-slate-400 mt-1 max-w-md">
                Branch Assignment is per-branch. Pick the branch you want to manage below,
                then come back here to assign items to its inventory.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              {outlets.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setScope(o.id)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-700/60 bg-slate-800/50 text-sm font-semibold text-slate-200 hover:bg-brand-500/10 hover:border-brand-500/50 hover:text-brand-300 transition-all"
                >
                  <span className={clsx('h-2 w-2 rounded-full', o.is_online ? 'bg-emerald-400' : 'bg-slate-600')} />
                  {o.name}
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Branch selected ────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Branch Assignment</h1>
          <p className="text-sm text-slate-500">
            Managing inventory for{' '}
            <span className="text-brand-400 font-semibold">{selectedOutlet?.name}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/inventory/movements" className="btn btn-outline border-slate-700/60 text-slate-300 text-sm">
            View Stock Ledger
          </Link>
          <Link href="/inventory" className="btn btn-outline border-slate-700/60 text-slate-300 text-sm">
            ← Inventory
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">

        {/* ── LEFT: Assign Panel ──────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card border-slate-700/60 bg-slate-900/50 p-5 space-y-4">
            <h2 className="font-bold text-slate-200 flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-brand-400" />
              Assign New Item to Branch
            </h2>

            {/* Search + Select */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  className="input pl-10 w-full bg-slate-800/50 text-sm"
                  placeholder="Search catalog..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="input w-full bg-slate-800/50 text-sm"
                value={selectedItemId}
                onChange={(e) => { setSelectedItemId(e.target.value); setSearch(''); }}
              >
                <option value="">— Pick an item to assign —</option>
                {unassigned.length === 0 && search && (
                  <option disabled>No matches found</option>
                )}
                {unassigned.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.display_name}{i.sku ? ` (${i.sku})` : ''} · {i.base_unit}
                  </option>
                ))}
              </select>
            </div>

            {/* Selected item summary */}
            {selectedItem && (
              <div className="rounded-xl bg-slate-800/40 border border-slate-700/50 p-3 space-y-1">
                <p className="font-semibold text-slate-200 text-sm">{selectedItem.display_name}</p>
                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span>Base unit: <span className="text-slate-300">{selectedItem.base_unit}</span></span>
                  <span>·</span>
                  <span>Kind: <span className="text-slate-300 capitalize">{selectedItem.kind}</span></span>
                  {selectedItem.sku && <><span>·</span><span>SKU: <span className="text-slate-300">{selectedItem.sku}</span></span></>}
                </div>
              </div>
            )}

            {/* Opening stock (optional) */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                <Info className="h-3.5 w-3.5" />
                Opening Stock (optional)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Qty {selectedItem ? `(${selectedItem.base_unit})` : ''}</label>
                  <input
                    type="number"
                    className="input w-full mt-1 text-sm bg-slate-800/50"
                    placeholder="0"
                    value={openingQty}
                    onChange={(e) => setOpeningQty(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider">Unit Cost (PKR)</label>
                  <input
                    type="number"
                    className="input w-full mt-1 text-sm bg-slate-800/50"
                    placeholder="0.00"
                    value={unitCost}
                    disabled={!openingQty}
                    onChange={(e) => setUnitCost(e.target.value)}
                  />
                </div>
              </div>
              {openingQty && unitCost && (
                <p className="text-xs text-emerald-400 font-medium">
                  Opening value: PKR {(Number(openingQty) * Number(unitCost)).toLocaleString()}
                </p>
              )}
            </div>

            {/* Success banner */}
            {success && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <p className="text-sm text-emerald-400 font-medium">Item assigned successfully!</p>
              </div>
            )}

            {/* Error */}
            {assignMutation.isError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-4 py-2.5">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                <p className="text-sm text-red-400">Assignment failed. Item may already be assigned.</p>
              </div>
            )}

            <button
              className="btn btn-primary w-full font-bold text-sm disabled:opacity-50"
              disabled={!selectedItemId || assignMutation.isPending}
              onClick={() => assignMutation.mutate()}
            >
              {assignMutation.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                  Assigning...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <PlusCircle className="h-4 w-4" />
                  Assign to {selectedOutlet?.name}
                </span>
              )}
            </button>
          </div>

          {/* Unassigned count info */}
          {unassigned.length > 0 && (
            <div className="flex items-start gap-2 text-xs text-slate-600 px-1">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span><span className="text-slate-400 font-medium">{unassigned.length}</span> catalog items not yet assigned to this branch.</span>
            </div>
          )}
        </div>

        {/* ── RIGHT: Assigned Items List ──────────────────────────────────── */}
        <div className="lg:col-span-3 card border-slate-700/60 bg-slate-900/50 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-700/60 flex items-center justify-between">
            <h2 className="font-bold text-slate-200 flex items-center gap-2">
              <Package className="h-4 w-4 text-emerald-400" />
              Assigned to {selectedOutlet?.name}
              <span className="text-slate-600 font-normal text-sm">({assigned.length})</span>
            </h2>
          </div>

          <div className="overflow-y-auto max-h-[600px]">
            {assignedLoading ? (
              <div className="py-16 flex flex-col items-center gap-3 text-slate-500">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                <p className="text-sm">Loading assignments...</p>
              </div>
            ) : assigned.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3 text-center px-6">
                <Package className="h-8 w-8 text-slate-700" />
                <p className="text-sm font-medium text-slate-400">No items assigned yet</p>
                <p className="text-xs text-slate-600">Use the panel on the left to assign your first item.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {assigned.map((row: any) => {
                  const stock = Number(row.current_stock ?? 0);
                  const reorder = Number(row.reorder_point ?? 0);
                  const isLow = stock <= reorder;
                  const isOut = stock === 0;
                  return (
                    <div key={row.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.02] transition-colors group">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-200 text-sm group-hover:text-brand-400 transition-colors truncate">
                          {row.display_name}
                        </p>
                        <p className="text-[10px] font-mono text-slate-600 mt-0.5">{row.sku || '—'}</p>
                      </div>
                      <div className="text-right ml-4 shrink-0">
                        <p className={clsx(
                          'tabular-nums font-bold text-sm',
                          isOut ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-slate-200'
                        )}>
                          {stock.toLocaleString()} <span className="text-[10px] font-normal text-slate-600">{row.base_unit}</span>
                        </p>
                        <p className="text-[10px] text-slate-600">reorder @ {reorder}</p>
                      </div>
                      <div className="ml-3 shrink-0">
                        {isOut
                          ? <span className="px-2 py-1 rounded-lg text-[10px] font-bold bg-red-500/10 border border-red-500/20 text-red-400">OUT</span>
                          : isLow
                            ? <span className="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center gap-1"><AlertTriangle className="h-2.5 w-2.5" /> LOW</span>
                            : <span className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">OK</span>
                        }
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
