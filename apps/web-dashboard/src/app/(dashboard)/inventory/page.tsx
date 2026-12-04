'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useOutletStore } from '@/store/outletStore';
import {
  Plus, PackageSearch, AlertTriangle, Search, TrendingUp,
  Building2, ChevronRight, ReceiptText, Sliders, Eye, Package2
} from 'lucide-react';
import Link from 'next/link';
import { clsx } from 'clsx';
import ReceiveStockModal from '@/components/inventory/ReceiveStockModal';
import StockAdjustmentModal from '@/components/inventory/StockAdjustmentModal';
import InventoryItemModal from '@/components/inventory/InventoryItemModal';

export default function InventoryPage() {
  const { scope, getSelectedOutlet, outlets, setScope } = useOutletStore();
  const outletId = scope === 'all' ? undefined : scope;
  const selectedOutlet = getSelectedOutlet();

  const [receivingItem, setReceivingItem] = useState<any | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<any | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [search, setSearch] = useState('');

  const itemsUrl = outletId
    ? `/inventory/items?outlet_id=${outletId}`
    : '/inventory/items';

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['inventory', 'stock', scope],
    queryFn: () => apiClient.get<{ data: any[] }>(itemsUrl),
  });

  const items = data?.data ?? [];

  const filteredItems = useMemo(() => {
    return items.filter(
      (i) =>
        i.display_name?.toLowerCase().includes(search.toLowerCase()) ||
        i.sku?.toLowerCase().includes(search.toLowerCase()),
    );
  }, [items, search]);

  const stockOf = (item: any) =>
    outletId ? Number(item.current_stock ?? 0) : Number(item.total_stock ?? item.current_stock ?? 0);

  const stats = useMemo(() => {
    const lowStock = items.filter(
      (i) => stockOf(i) <= Number(i.reorder_point ?? 0),
    ).length;
    const totalValue = items.reduce(
      (acc, i) => acc + stockOf(i) * Number(i.wavg_cost_per_base_unit || 0),
      0,
    );
    return { lowStock, totalValue, totalItems: items.length };
  }, [items, outletId]);

  const getStatusBadge = (item: any) => {
    const onHand = stockOf(item);
    const reorder = Number(item.reorder_point ?? 0);
    if (onHand === 0) return { label: 'OUT', color: 'bg-red-500/20 text-red-300 border border-red-500/30' };
    if (onHand <= reorder) return { label: 'LOW', color: 'bg-amber-500/20 text-amber-300 border border-amber-500/30' };
    return { label: 'OK', color: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' };
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Inventory Management</h1>
          <p className="text-sm text-slate-500">
            {outletId
              ? `Branch stock at · ${selectedOutlet?.name}`
              : 'Tenant catalog — select a branch below to manage stock'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-500" htmlFor="inventory-outlet-scope">Stock scope</label>
          <select
            id="inventory-outlet-scope"
            className="input h-9 min-w-[180px] border-slate-700/60 bg-slate-800/40 text-xs"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          >
            <option value="all">All assigned branches</option>
            {outlets.map((outlet) => (
              <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
            ))}
          </select>
          <Link href="/inventory/branches" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            <Building2 className="h-4 w-4" /> Branch Assignment
          </Link>
          <Link href="/inventory/waste" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Waste & Damage
          </Link>
          <Link href="/inventory/movements" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            <ReceiptText className="h-4 w-4" /> Stock Ledger
          </Link>
          <Link href="/inventory/purchase-orders" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            Purchase Orders
          </Link>
          <Link href="/inventory/vendors" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            Vendors
          </Link>
          <Link href="/inventory/stock-take" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300 flex items-center gap-1.5">
            Stock Take
          </Link>
          <button
            className="btn btn-primary shadow-lg shadow-brand-500/20 flex items-center gap-1.5"
            onClick={() => setIsAddingItem(true)}
          >
            <Plus className="h-4 w-4" /> Add Raw Material
          </button>
        </div>
      </div>

      {/* ── Branch Selector Banner (when in All mode) ── */}
      {scope === 'all' && (
        <div className="card overflow-hidden border border-brand-500/30 bg-slate-900/60 relative">
          <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-brand-400 to-brand-600" />
          <div className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-400 shrink-0">
              <Building2 className="h-7 w-7" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-bold text-white">Select a Branch to Manage Stock</h2>
              <p className="text-sm text-slate-400 mt-0.5">
                You're viewing the <span className="text-slate-200 font-medium">Tenant Catalog</span> (all items).
                Choose a branch below to receive stock, log damage, or adjust quantities.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              {outlets.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setScope(o.id)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-700/60 bg-slate-800/40 text-sm font-semibold text-slate-200 hover:bg-brand-500/10 hover:border-brand-500/50 hover:text-brand-300 transition-all"
                >
                  <span className={clsx('h-2 w-2 rounded-full', o.is_online ? 'bg-emerald-400' : 'bg-slate-600')} />
                  {o.name}
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Stats ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
              <PackageSearch className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Total Items</p>
              <p className="text-2xl font-bold text-white">{stats.totalItems}</p>
            </div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Low / Out of Stock</p>
              <p className={clsx('text-2xl font-bold', stats.lowStock > 0 ? 'text-amber-400' : 'text-white')}>
                {stats.lowStock}
              </p>
            </div>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Est. Inventory Value</p>
              <div className="flex items-baseline gap-1">
                <span className="text-xs text-slate-500">PKR</span>
                <p className="text-2xl font-bold text-white">{stats.totalValue.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Search ── */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input
          className="input pl-10 bg-slate-900/40 border-slate-700/60"
          placeholder="Search items by name or SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* ── Item Table ── */}
      <div className="card overflow-hidden border-slate-700/60 bg-slate-900/40 shadow-xl backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr className="bg-slate-800/40">
                <th className="py-4 pl-6 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Raw Material</th>
                <th className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Kind</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">On Hand</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Reorder At</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Unit</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">WAC / Base Unit</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Status</th>
                <th className="pr-6 text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-24 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      <p>Loading inventory data...</p>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-sm text-red-400">
                    Could not load inventory: {(error as Error).message}
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Package2 className="h-8 w-8 text-slate-600" />
                      <p className="text-sm font-medium text-slate-400">
                        {outletId
                          ? 'No items assigned to this branch yet.'
                          : 'No inventory items found.'}
                      </p>
                      {outletId && (
                        <Link href="/inventory/branches" className="btn btn-sm btn-outline border-slate-700 text-slate-400 text-xs">
                          Go to Branch Assignment →
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const onHand = stockOf(item);
                  const status = getStatusBadge(item);
                  return (
                    <tr key={item.id} className="group transition-colors hover:bg-white/[0.025]">
                      <td className="py-4 pl-6">
                        <p className="font-semibold text-slate-100 group-hover:text-brand-400 transition-colors">
                          {item.display_name}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500 mt-0.5">{item.sku || '—'}</p>
                      </td>
                      <td>
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-800/60 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                          {item.kind?.replace('_', ' ')}
                        </span>
                      </td>
                      <td
                        className={clsx(
                          'text-right tabular-nums font-bold text-base',
                          onHand === 0 ? 'text-red-400' : onHand <= Number(item.reorder_point ?? 0) ? 'text-amber-400' : 'text-slate-100',
                        )}
                      >
                        {onHand.toLocaleString()}
                      </td>
                      <td className="text-right tabular-nums text-slate-500 text-xs">
                        {Number(item.reorder_point).toLocaleString()}
                      </td>
                      <td className="text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                            {item.base_unit}
                          </span>
                          {item.stocking_unit && item.stocking_unit !== item.base_unit && (
                            <span className="text-[9px] text-slate-600">stocked in {item.stocking_unit}</span>
                          )}
                        </div>
                      </td>
                      <td className="text-right tabular-nums text-slate-400 text-xs">
                        {Number(item.wavg_cost_per_base_unit) > 0
                          ? `PKR ${Number(item.wavg_cost_per_base_unit).toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="text-center">
                        <span className={clsx('inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold', status.color)}>
                          {status.label === 'LOW' && <AlertTriangle className="h-3 w-3" />}
                          {status.label}
                        </span>
                      </td>
                      <td className="pr-6 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          {/* Edit — always visible */}
                          <button
                            onClick={() => setEditingItem(item)}
                            className="btn btn-ghost btn-sm text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:bg-slate-700/50"
                          >
                            <Eye className="h-3 w-3 mr-1" /> Edit
                          </button>
                          {/* Adjust — requires branch selected */}
                          <button
                            onClick={() => outletId ? setAdjustingItem(item) : undefined}
                            disabled={!outletId}
                            title={!outletId ? 'Select a branch first' : 'Adjust stock quantity'}
                            className="btn btn-ghost btn-sm text-[10px] font-bold uppercase tracking-wider text-amber-400 hover:bg-amber-400/10 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Sliders className="h-3 w-3 mr-1" /> Adjust
                          </button>
                          {/* Receive — requires branch selected */}
                          <button
                            onClick={() => outletId ? setReceivingItem(item) : undefined}
                            disabled={!outletId}
                            title={!outletId ? 'Select a branch first' : 'Receive stock into branch'}
                            className="btn btn-primary btn-sm text-[10px] font-bold uppercase tracking-wider shadow-md disabled:opacity-30 disabled:cursor-not-allowed disabled:shadow-none"
                          >
                            + Receive
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!outletId && filteredItems.length > 0 && (
          <div className="border-t border-slate-700/40 px-6 py-3 bg-slate-900/20 flex items-center gap-2 text-xs text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-brand-400 shrink-0" />
            <span><span className="text-brand-400 font-medium">Tip:</span> The <em>Receive</em> and <em>Adjust</em> buttons activate once you pick a branch from the panel above.</span>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      <InventoryItemModal isOpen={isAddingItem} onClose={() => setIsAddingItem(false)} />
      <InventoryItemModal isOpen={!!editingItem} item={editingItem} onClose={() => setEditingItem(null)} />

      {receivingItem && outletId && (
        <ReceiveStockModal
          item={receivingItem}
          outletId={outletId}
          onClose={() => setReceivingItem(null)}
        />
      )}

      {adjustingItem && outletId && (
        <StockAdjustmentModal
          item={adjustingItem}
          outletId={outletId}
          onClose={() => setAdjustingItem(null)}
        />
      )}
    </div>
  );
}
