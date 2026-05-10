'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  Search, Plus, Building2, ChevronRight, AlertTriangle,
  CheckCircle2, Clock, XCircle, Filter, Loader2,
} from 'lucide-react';

interface Client {
  id: string;
  legal_name: string;
  display_name: string;
  primary_contact_email: string;
  primary_contact_phone: string;
  ownership_arch: string;
  subscription_status: string;
  status: string;
  province: string;
  plan_name: string;
  plan_code: string;
  outlet_count: number;
  active_devices: number;
  created_at: string;
}

const STATUS_STYLES: Record<string, { color: string; icon: React.ElementType }> = {
  active:      { color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20', icon: CheckCircle2 },
  trial:       { color: 'bg-amber-500/15 text-amber-400 border-amber-500/20',       icon: Clock },
  onboarding:  { color: 'bg-blue-500/15 text-blue-400 border-blue-500/20',          icon: Clock },
  suspended:   { color: 'bg-red-500/15 text-red-400 border-red-500/20',             icon: XCircle },
  cancelled:   { color: 'bg-slate-700/60 text-slate-500 border-slate-600/30',       icon: XCircle },
};

const ARCH_LABELS: Record<string, string> = {
  A_single_owner: 'Single Owner',
  B_partnership:  'Partnership',
  C_franchise:    'Franchise',
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.cancelled!;
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${s.color}`}>
      <Icon size={10} /> {status}
    </span>
  );
}

export default function ClientsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['clients', search, statusFilter, page],
    queryFn: () =>
      api.get<{ data: Client[]; total: number; page: number }>(
        `/clients?search=${search}&status=${statusFilter}&page=${page}&limit=20`
      ),
    placeholderData: (prev) => prev,
  });

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Clients</h1>
          <p className="text-sm text-slate-400 mt-1">
            {data?.total ?? 0} total clients across all plans
          </p>
        </div>
        <button
          onClick={() => router.push('/dashboard/clients/new')}
          className="btn-premium flex items-center gap-2"
        >
          <Plus size={16} /> Provision Client
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="glass-input pl-9 text-sm h-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="glass-input h-10 text-sm w-40"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="trial">Trial</option>
          <option value="onboarding">Onboarding</option>
          <option value="suspended">Suspended</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} /> {(error as Error).message}
        </div>
      )}

      {/* Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left">
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Client</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Plan</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Arch</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Outlets</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Devices</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">Joined</th>
                <th className="px-5 py-3.5 w-10" />
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? [...Array(8)].map((_, i) => (
                    <tr key={i} className="border-b border-white/5">
                      {[...Array(8)].map((_, j) => (
                        <td key={j} className="px-5 py-4">
                          <div className="h-4 bg-slate-800 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                : data?.data.map((client) => (
                    <tr
                      key={client.id}
                      onClick={() => router.push(`/dashboard/clients/${client.id}`)}
                      className="border-b border-white/5 hover:bg-white/3 cursor-pointer transition-colors group"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-white/10 flex items-center justify-center text-xs font-bold text-slate-400">
                            {client.legal_name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-200 group-hover:text-white transition-colors">
                              {client.legal_name}
                            </p>
                            <p className="text-xs text-slate-500">{client.primary_contact_email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-slate-300">{client.plan_name || '—'}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-xs text-slate-400">
                          {ARCH_LABELS[client.ownership_arch] || client.ownership_arch}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{client.outlet_count}</td>
                      <td className="px-5 py-4 text-slate-300">{client.active_devices}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={client.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {new Date(client.created_at).toLocaleDateString('en-PK')}
                      </td>
                      <td className="px-5 py-4">
                        <ChevronRight size={14} className="text-slate-600 group-hover:text-slate-400 transition-colors" />
                      </td>
                    </tr>
                  ))}
              {!isLoading && !data?.data.length && (
                <tr>
                  <td colSpan={8} className="px-5 py-16 text-center text-slate-500">
                    <Building2 size={32} className="mx-auto mb-3 text-slate-700" />
                    No clients found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between text-sm">
            <span className="text-slate-500 text-xs">
              Page {page} of {totalPages} · {data?.total} clients
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-40 hover:bg-slate-700 text-xs transition-colors"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 disabled:opacity-40 hover:bg-slate-700 text-xs transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
