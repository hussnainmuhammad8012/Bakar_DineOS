'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Store, Wifi, WifiOff, Search, ClipboardList } from 'lucide-react';
import Link from 'next/link';

interface Outlet {
  id: string;
  name: string;
  is_online: boolean;
  active_orders: number;
  last_heartbeat: number;
}

export default function OutletsPage() {
  const [search, setSearch] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['outlets-status'],
    queryFn: () => apiClient.get<{ outlets: Outlet[] }>('/outlets/status'),
    refetchInterval: 30_000,
  });

  const outlets = (data?.outlets ?? []).filter((outlet) =>
    outlet.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>
          Outlets
        </h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Monitor branch connectivity and active orders.
        </p>
      </div>

      <div className="relative max-w-md">
        <input
          className="input w-full pl-10"
          placeholder="Search outlets..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-32 rounded-brand" />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-brand border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
          Outlet status could not be loaded. Check your connection and permissions.
        </p>
      ) : outlets.length === 0 ? (
        <div className="rounded-brand border border-slate-700/50 p-10 text-center">
          <Store className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm text-slate-300">No matching outlets found.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {outlets.map((outlet) => (
            <Link
              key={outlet.id}
              href={`/outlets/${outlet.id}/config`}
              className="card card-body block transition hover:opacity-90"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold" style={{ color: 'var(--color-text)' }}>
                  {outlet.name}
                </h2>
                {outlet.is_online ? (
                  <Wifi className="h-4 w-4 shrink-0" style={{ color: 'var(--color-success)' }} />
                ) : (
                  <WifiOff className="h-4 w-4 shrink-0" style={{ color: 'var(--color-danger)' }} />
                )}
              </div>
              <div className="mt-5 flex items-center justify-between text-sm" style={{ color: 'var(--color-text-muted)' }}>
                <span className="inline-flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />
                  {outlet.active_orders} active orders
                </span>
                <span className={outlet.is_online ? 'text-emerald-400' : 'text-slate-500'}>
                  {outlet.is_online ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="mt-2 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                {outlet.last_heartbeat
                  ? `Last heartbeat: ${new Date(outlet.last_heartbeat).toLocaleString()}`
                  : 'No heartbeat recorded'}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
