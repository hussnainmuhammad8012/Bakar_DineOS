'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, PackageSearch, AlertTriangle, Search, TrendingUp, DollarSign, Users } from 'lucide-react';
import Link from 'next/link';
import { clsx } from 'clsx';
import ReceiveStockModal from '@/components/inventory/ReceiveStockModal';
import StockAdjustmentModal from '@/components/inventory/StockAdjustmentModal';
import InventoryItemModal from '@/components/inventory/InventoryItemModal';

export default function InventoryPage() {
  const [receivingItem, setReceivingItem] = useState<any | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<any | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', 'stock'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });
  
  const items = data?.data ?? [];

  const filteredItems = useMemo(() => {
    return items.filter(i => 
      i.display_name?.toLowerCase().includes(search.toLowerCase()) || 
      i.sku?.toLowerCase().includes(search.toLowerCase())
    );
  }, [items, search]);

  const stats = useMemo(() => {
    const lowStock = items.filter(i => Number(i.current_stock) <= Number(i.reorder_point)).length;
    const totalValue = items.reduce((acc, i) => acc + (Number(i.current_stock) * Number(i.wavg_cost_per_base_unit || 0)), 0);
    return { lowStock, totalValue, totalItems: items.length };
  }, [items]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Inventory Management</h1>
          <p className="text-sm text-slate-500">Track raw materials, monitor stock levels, and manage procurement.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/inventory/purchase-orders" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300">
            Purchase Orders
          </Link>
          <Link href="/inventory/vendors" className="btn btn-outline border-slate-700/60 bg-slate-800/20 text-slate-300">
            Vendors
          </Link>
          <button className="btn btn-primary shadow-lg shadow-brand-500/20" onClick={() => setIsAddingItem(true)}>
            <Plus className="h-4 w-4" /> Add Raw Material
          </button>
        </div>
      </div>

      {/* KPI Tiles */}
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
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Low Stock Items</p>
              <p className="text-2xl font-bold text-white">{stats.lowStock}</p>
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

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input 
          className="input pl-10 bg-slate-900/40 border-slate-700/60" 
          placeholder="Search items by name or SKU..." 
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-hidden border-slate-700/60 bg-slate-900/40 shadow-xl backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr className="bg-slate-800/40">
                <th className="py-4 pl-6 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Raw Material</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">On Hand</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Reorder Pt</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Unit</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Avg Cost</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Status</th>
                <th className="pr-6 text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                 <tr><td colSpan={7} className="py-24 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      <p>Loading inventory data...</p>
                    </div>
                 </td></tr>
              ) : filteredItems.length === 0 ? (
                <tr><td colSpan={7} className="py-24 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/40 text-slate-600">
                      <PackageSearch className="h-6 w-6" />
                    </div>
                    <p className="text-sm text-slate-500">No inventory items found matching your criteria.</p>
                  </div>
                </td></tr>
              ) : filteredItems.map(item => {
                const belowReorder = Number(item.current_stock) <= Number(item.reorder_point);
                return (
                  <tr key={item.id} className="group transition-colors hover:bg-white/[0.02]">
                    <td className="py-4 pl-6">
                      <p className="font-semibold text-slate-100 group-hover:text-brand-400 transition-colors">{item.display_name}</p>
                      <p className="text-[10px] font-mono text-slate-500">{item.sku || 'NO-SKU'}</p>
                    </td>
                    <td className={clsx('text-right tabular-nums font-medium', belowReorder ? 'text-red-400' : 'text-slate-100')}>
                      {Number(item.current_stock).toLocaleString()}
                    </td>
                    <td className="text-right tabular-nums text-slate-500 text-xs">{item.reorder_point}</td>
                    <td className="text-center">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                        {item.base_unit}
                      </span>
                    </td>
                    <td className="text-right tabular-nums text-slate-400 text-xs">
                      {Number(item.wavg_cost_per_base_unit) > 0 ? `PKR ${Number(item.wavg_cost_per_base_unit).toLocaleString()}` : '—'}
                    </td>
                    <td className="text-center">
                      {belowReorder
                        ? <span className="badge badge-red py-1 px-2 text-[10px] font-bold"><AlertTriangle className="mr-1 h-3 w-3" />LOW</span>
                        : <span className="badge badge-green py-1 px-2 text-[10px] font-bold">STABLE</span>}
                    </td>
                    <td className="pr-6 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => setAdjustingItem(item)}
                          className="btn btn-ghost btn-sm text-[10px] font-bold uppercase tracking-wider text-amber-400 hover:bg-amber-400/10"
                        >
                          Adjust
                        </button>
                        <button 
                          onClick={() => setReceivingItem(item)}
                          className="btn btn-primary btn-sm text-[10px] font-bold uppercase tracking-wider shadow-md"
                        >
                          Receive
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <InventoryItemModal 
        isOpen={isAddingItem} 
        onClose={() => setIsAddingItem(false)} 
      />

      {receivingItem && (
        <ReceiveStockModal 
          item={receivingItem} 
          onClose={() => setReceivingItem(null)} 
        />
      )}

      {adjustingItem && (
        <StockAdjustmentModal 
          item={adjustingItem} 
          onClose={() => setAdjustingItem(null)} 
        />
      )}
    </div>
  );
}
