'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useOutletStore } from '@/store/outletStore';
import {
  ArrowDownToLine, ArrowUpFromLine, Search, Activity,
  ReceiptText, Building2, FilterX, Trash2, BarChart3, Package
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { clsx } from 'clsx';

const MOVEMENT_TYPES = [
  { key: 'all',        label: 'All',        color: 'text-slate-300',   bg: 'bg-slate-700/60' },
  { key: 'purchase',   label: 'Received',   color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  { key: 'adjustment', label: 'Adjustment', color: 'text-blue-400',    bg: 'bg-blue-500/10' },
  { key: 'waste',      label: 'Waste',      color: 'text-amber-400',   bg: 'bg-amber-500/10' },
  { key: 'damage',     label: 'Damage',     color: 'text-red-400',     bg: 'bg-red-500/10' },
  { key: 'sale',       label: 'Sale',       color: 'text-purple-400',  bg: 'bg-purple-500/10' },
  { key: 'transfer',   label: 'Transfer',   color: 'text-cyan-400',    bg: 'bg-cyan-500/10' },
];

function getMovementStyle(type: string, direction: string) {
  const t = type?.toLowerCase() ?? '';
  if (t === 'purchase')   return { icon: 'in',  color: 'text-emerald-400', label: 'Purchase', bg: 'bg-emerald-500/10 border-emerald-500/20' };
  if (t === 'adjustment') return { icon: direction, color: direction === 'in' ? 'text-blue-400' : 'text-amber-400', label: 'Adjustment', bg: 'bg-blue-500/10 border-blue-500/20' };
  if (t === 'waste')      return { icon: 'out', color: 'text-amber-400',   label: 'Waste',    bg: 'bg-amber-500/10 border-amber-500/20' };
  if (t === 'damage')     return { icon: 'out', color: 'text-red-400',     label: 'Damage',   bg: 'bg-red-500/10 border-red-500/20' };
  if (t.includes('sale')) return { icon: 'out', color: 'text-purple-400',  label: 'Sale',     bg: 'bg-purple-500/10 border-purple-500/20' };
  if (t.includes('transfer')) return { icon: direction, color: 'text-cyan-400', label: 'Transfer', bg: 'bg-cyan-500/10 border-cyan-500/20' };
  return { icon: direction, color: 'text-slate-400', label: type, bg: 'bg-slate-800 border-slate-700' };
}

export default function StockMovementsPage() {
  const { scope, getSelectedOutlet } = useOutletStore();
  const outletId = scope === 'all' ? undefined : scope;
  const selectedOutlet = getSelectedOutlet();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const url = outletId
    ? `/inventory/movements?outlet_id=${outletId}&limit=200`
    : '/inventory/movements?limit=200';

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', 'movements', scope],
    queryFn: () => apiClient.get<{ data: any[] }>(url),
  });

  const movements = data?.data ?? [];

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const matchSearch =
        !search ||
        m.item_name?.toLowerCase().includes(search.toLowerCase()) ||
        m.reason?.toLowerCase().includes(search.toLowerCase()) ||
        m.outlet_name?.toLowerCase().includes(search.toLowerCase());
      const matchType =
        typeFilter === 'all' ||
        m.movement_type?.toLowerCase().includes(typeFilter);
      return matchSearch && matchType;
    });
  }, [movements, search, typeFilter]);

  // Summary stats
  const stats = useMemo(() => {
    const totalIn  = movements.filter(m => m.direction === 'in').reduce((a, m) => a + Number(m.qty ?? 0), 0);
    const totalOut = movements.filter(m => m.direction === 'out').reduce((a, m) => a + Number(m.qty ?? 0), 0);
    const wasteQty = movements.filter(m => ['waste','damage'].includes(m.movement_type?.toLowerCase())).reduce((a,m) => a + Number(m.qty ?? 0), 0);
    return { totalIn, totalOut, wasteQty, total: movements.length };
  }, [movements]);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <ReceiptText className="h-6 w-6 text-brand-400" />
            Stock Ledger
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {outletId
              ? `Transaction history · ${selectedOutlet?.name}`
              : 'Organization-wide inventory movements'}
          </p>
        </div>
        <Link href="/inventory" className="btn btn-outline border-slate-700/60 text-slate-300">
          ← Back to Inventory
        </Link>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-4 border-slate-700/40 bg-slate-900/40">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Total Entries</p>
          <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
        </div>
        <div className="card p-4 border-emerald-500/20 bg-emerald-500/5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Stock In (qty)</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.totalIn.toLocaleString()}</p>
        </div>
        <div className="card p-4 border-slate-700/40 bg-slate-900/40">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Stock Out (qty)</p>
          <p className="text-2xl font-bold text-slate-300 mt-1">{stats.totalOut.toLocaleString()}</p>
        </div>
        <div className="card p-4 border-amber-500/20 bg-amber-500/5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600">Waste / Damage</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{stats.wasteQty.toLocaleString()}</p>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            className="input pl-10 bg-slate-900/40 border-slate-700/60 w-full"
            placeholder="Search item, branch, reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {MOVEMENT_TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setTypeFilter(t.key)}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider border transition-all',
                typeFilter === t.key
                  ? `${t.bg} ${t.color} border-current`
                  : 'border-slate-700/60 bg-slate-800/30 text-slate-500 hover:text-slate-300 hover:border-slate-600'
              )}
            >
              {t.label}
            </button>
          ))}
          {(search || typeFilter !== 'all') && (
            <button
              onClick={() => { setSearch(''); setTypeFilter('all'); }}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-1"
            >
              <FilterX className="h-3 w-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Ledger Table ── */}
      <div className="card overflow-hidden border-slate-700/60 bg-slate-900/40 shadow-xl backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr className="bg-slate-800/40">
                <th className="py-4 pl-6 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500 w-40">Date & Time</th>
                <th className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Branch</th>
                <th className="text-left text-[10px] font-bold uppercase tracking-widest text-slate-500">Item</th>
                <th className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-500">Type</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Direction</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Qty</th>
                <th className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Unit Cost</th>
                <th className="pr-6 text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Notes / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-24 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      <p className="text-sm">Loading ledger...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Activity className="h-8 w-8 text-slate-700" />
                      <p className="text-sm font-medium text-slate-400">No movements found.</p>
                      <p className="text-xs text-slate-600">
                        {movements.length > 0 ? 'Try adjusting your filters.' : 'Receive stock to see the first entry here.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMovements.map((move) => {
                  const style = getMovementStyle(move.movement_type, move.direction);
                  const isIn = style.icon === 'in';
                  return (
                    <tr key={move.id} className="group hover:bg-white/[0.018] transition-colors">
                      <td className="py-3.5 pl-6">
                        <p className="text-sm font-medium text-slate-300">
                          {format(new Date(move.occurred_at), 'dd MMM yyyy')}
                        </p>
                        <p className="text-[11px] text-slate-600 font-mono">
                          {format(new Date(move.occurred_at), 'HH:mm')}
                        </p>
                      </td>
                      <td>
                        <span className="flex items-center gap-1.5 text-sm text-slate-400">
                          <Building2 className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                          {move.outlet_name}
                        </span>
                      </td>
                      <td>
                        <p className="font-semibold text-slate-200 group-hover:text-brand-400 transition-colors">
                          {move.item_name}
                        </p>
                        <p className="text-[10px] text-slate-600">{move.stocking_unit}</p>
                      </td>
                      <td className="text-center">
                        <span className={clsx(
                          'inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wide border',
                          style.bg
                        )}>
                          <span className={style.color}>{style.label}</span>
                        </span>
                      </td>
                      <td className="text-right">
                        {isIn
                          ? <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-bold"><ArrowDownToLine className="h-3.5 w-3.5" /> IN</span>
                          : <span className="inline-flex items-center gap-1 text-red-400 text-xs font-bold">OUT <ArrowUpFromLine className="h-3.5 w-3.5" /></span>
                        }
                      </td>
                      <td className={clsx('text-right tabular-nums font-bold', isIn ? 'text-emerald-400' : 'text-red-400')}>
                        {isIn ? '+' : '-'}{Number(move.qty).toLocaleString()}
                        <span className="ml-1 text-[10px] font-normal text-slate-600">{move.stocking_unit}</span>
                      </td>
                      <td className="text-right tabular-nums text-slate-400 text-sm">
                        {Number(move.cost_at_movement ?? 0) > 0
                          ? `PKR ${Number(move.cost_at_movement).toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="pr-6 text-right text-xs text-slate-500 max-w-[180px]">
                        <span className="block truncate" title={move.reason}>
                          {move.reason || '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredMovements.length > 0 && (
          <div className="border-t border-slate-700/40 px-6 py-3 bg-slate-900/20 text-xs text-slate-600 flex items-center justify-between">
            <span>Showing <span className="text-slate-400 font-medium">{filteredMovements.length}</span> of <span className="text-slate-400 font-medium">{movements.length}</span> movements</span>
            <span className="text-slate-700">Most recent first · max 200 entries</span>
          </div>
        )}
      </div>
    </div>
  );
}
