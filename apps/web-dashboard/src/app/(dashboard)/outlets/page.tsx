'use client';
/**
 * D-003 — Outlets List
 */
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Store, Wifi, WifiOff, TrendingUp, Users } from 'lucide-react';
import Link from 'next/link';

interface Outlet {
  id: string;
  name: string;
  address: string;
  is_online: boolean;
  active_orders: number;
  today_revenue: number;
  staff_count: number;
}

export default function OutletsPage() {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['outlets', search],
    queryFn: () => apiClient.get<{ outlets: Outlet[] }>(`/outlets?search=${encodeURIComponent(search)}`),
  });

  const outlets = data?.outlets ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Outlets</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Manage branches and monitor live status.</p>
        </div>
      </div>

      <div className="relative max-w-md">
        <input
          className="input pl-10"
          placeholder="Search outlets..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <Store className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-text-muted)' }} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-32 rounded-brand" />
          ))
        ) : outlets.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>No outlets found.</p>
        ) : (
          outlets.map(outlet => (
            <Link key={outlet.id} href={`/outlets/${outlet.id}/config`} className="card card-body block transition hover:opacity-90">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>{outlet.name}</h3>
                {outlet.is_online ? (
                  <Wifi className="h-4 w-4" style={{ color: 'var(--color-success)' }} />
                ) : (
                  <WifiOff className="h-4 w-4" style={{ color: 'var(--color-danger)' }} />
                )}
              </div>
              <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>{outlet.address}</p>
              <div className="mt-4 flex items-center gap-4 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                <span className="flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> PKR {Math.round(outlet.today_revenue).toLocaleString('en-PK')}</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {outlet.staff_count}</span>
                <span>{outlet.active_orders} active</span>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
