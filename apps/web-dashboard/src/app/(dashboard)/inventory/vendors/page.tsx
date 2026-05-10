'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Users, Search, ChevronRight, Phone, Mail, Building2 } from 'lucide-react';
import Link from 'next/link';
import VendorModal from '@/components/inventory/VendorModal';

export default function VendorsPage() {
  const [search, setSearch] = useState('');
  const [isAddingVendor, setIsAddingVendor] = useState(false);
  const [editingVendor, setEditingVendor] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', 'vendors'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/vendors'),
  });

  const vendors = data?.data ?? [];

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
            <h1 className="text-2xl font-bold tracking-tight text-white">Vendor Directory</h1>
            <p className="text-sm text-slate-500">Manage your suppliers, contact info, and procurement history.</p>
          </div>
        </div>
        <button className="btn btn-primary shadow-lg shadow-brand-500/20" onClick={() => setIsAddingVendor(true)}>
          <Plus className="h-4 w-4" /> Add Vendor
        </button>
      </div>

      <div className="flex gap-4 items-center rounded-xl border border-white/5 bg-slate-900/40 p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input 
            className="input pl-10" 
            placeholder="Search by vendor name or contact..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card p-5 animate-pulse border-slate-800 bg-slate-900/40">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-lg bg-slate-800" />
                <div className="space-y-2">
                  <div className="h-4 w-24 bg-slate-800 rounded" />
                  <div className="h-3 w-16 bg-slate-800 rounded" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 w-full bg-slate-800 rounded" />
                <div className="h-3 w-2/3 bg-slate-800 rounded" />
              </div>
            </div>
          ))
        ) : vendors.length === 0 ? (
          <div className="col-span-full py-24 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/40 text-slate-600">
                <Building2 className="h-6 w-6" />
              </div>
              <p className="text-sm text-slate-500">No vendors added yet.</p>
            </div>
          </div>
        ) : vendors.map(vendor => (
          <div key={vendor.id} className="card p-5 border-slate-700/40 bg-slate-900/40 hover:border-brand-500/30 transition-all group">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 font-bold text-lg">
                  {vendor.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-100 group-hover:text-brand-400 transition-colors">{vendor.name}</h3>
                  <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">{vendor.category || 'Supplier'}</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingVendor(vendor)}
                className="btn btn-ghost btn-icon btn-sm"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Phone className="h-3 w-3" /> {vendor.phone || 'No phone'}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Mail className="h-3 w-3" /> {vendor.email || 'No email'}
              </div>
            </div>

            <div className="pt-4 border-t border-white/5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Open Balance</p>
                <p className="text-sm font-bold text-slate-200">PKR {Number(vendor.balance || 0).toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Last Order</p>
                <p className="text-xs text-slate-300">{vendor.last_order_date ? new Date(vendor.last_order_date).toLocaleDateString() : '—'}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <VendorModal 
        isOpen={isAddingVendor || !!editingVendor} 
        onClose={() => {
          setIsAddingVendor(false);
          setEditingVendor(null);
        }}
        vendor={editingVendor}
      />
    </div>
  );
}
