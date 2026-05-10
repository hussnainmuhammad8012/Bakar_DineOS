'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, ShoppingCart, Search, FileText, ChevronRight, Clock, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';
import Link from 'next/link';
import PurchaseOrderModal from '@/components/inventory/PurchaseOrderModal';

export default function PurchaseOrdersPage() {
  const [search, setSearch] = useState('');
  const [isCreatingPO, setIsCreatingPO] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', 'purchase-orders'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/purchase-orders'),
  });

  const pos = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link 
            href="/inventory" 
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700/60 bg-slate-800/20 text-slate-400 hover:text-white transition-colors"
          >
            <ChevronRight className="h-5 w-5 rotate-180" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Purchase Orders</h1>
            <p className="text-sm text-slate-500">Manage procurement, vendor requests, and stock reception.</p>
          </div>
        </div>
        <button className="btn btn-primary shadow-lg shadow-brand-500/20" onClick={() => setIsCreatingPO(true)}>
          <Plus className="h-4 w-4" /> Create PO
        </button>
      </div>

      <div className="flex gap-4 items-center rounded-xl border border-white/5 bg-slate-900/40 p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input 
            className="input pl-10" 
            placeholder="Search by PO number or vendor..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden border-slate-700/60 bg-slate-900/40 shadow-xl">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr className="bg-slate-800/40">
                <th className="py-4 pl-6 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">PO Number</th>
                <th className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Vendor</th>
                <th className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Date</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Amount</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Status</th>
                <th className="pr-6 text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      <p className="text-sm text-slate-500">Loading purchase orders...</p>
                    </div>
                  </td>
                </tr>
              ) : pos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/40 text-slate-600">
                        <FileText className="h-6 w-6" />
                      </div>
                      <p className="text-sm text-slate-500">No purchase orders found.</p>
                      <button 
                        onClick={() => setIsCreatingPO(true)}
                        className="btn btn-outline btn-sm border-slate-700 text-slate-400 mt-2"
                      >
                        Create your first PO
                      </button>
                    </div>
                  </td>
                </tr>
              ) : pos.map(po => (
                <tr key={po.id} className="group transition-colors hover:bg-white/[0.02]">
                  <td className="py-4 pl-6">
                    <span className="font-mono text-sm font-bold text-slate-300">#{po.po_number}</span>
                  </td>
                  <td>
                    <p className="font-semibold text-slate-100">{po.vendor_name}</p>
                  </td>
                  <td>
                    <p className="text-xs text-slate-400">{new Date(po.created_at).toLocaleDateString()}</p>
                  </td>
                  <td className="text-right tabular-nums text-slate-100 font-semibold">
                    PKR {Number(po.total_pkr).toLocaleString()}
                  </td>
                  <td className="text-center">
                    <span className={clsx(
                      'badge py-1 px-2 text-[10px] font-bold uppercase tracking-wider',
                      po.status === 'received' ? 'badge-green' : 'badge-yellow'
                    )}>
                      {po.status === 'received' ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <Clock className="mr-1 h-3 w-3" />}
                      {po.status}
                    </span>
                  </td>
                  <td className="pr-6 text-right">
                    <button className="btn btn-ghost btn-sm text-[10px] font-bold uppercase tracking-wider text-brand-400">
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PurchaseOrderModal 
        isOpen={isCreatingPO} 
        onClose={() => setIsCreatingPO(false)} 
      />
    </div>
  );
}
