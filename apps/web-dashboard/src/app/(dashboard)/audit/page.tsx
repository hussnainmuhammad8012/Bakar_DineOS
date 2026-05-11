'use client';
/**
 * D-011 — Audit Logs & Priority Flags
 */
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Search, AlertTriangle, ShieldCheck } from 'lucide-react';

interface AuditEvent {
  id: number;
  occurred_at: string;
  actor_type: string;
  actor_id: string;
  module: string;
  action: string;
  resource_type: string;
  resource_id: string;
  ip_address: string;
  metadata: Record<string, unknown>;
}

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['audit', search, moduleFilter],
    queryFn: () => apiClient.get<{ events: AuditEvent[] }>(
      `/compliance/audit?search=${encodeURIComponent(search)}&module=${moduleFilter}&limit=100`
    ),
  });

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Audit Logs</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Immutable record of all sensitive actions across the tenant.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-brand border p-4" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-text-muted)' }} />
          <input
            className="input pl-10"
            placeholder="Search by actor, action, or resource..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-40" value={moduleFilter} onChange={e => setModuleFilter(e.target.value)}>
          <option value="">All Modules</option>
          <option value="orders">Orders</option>
          <option value="cash">Cash</option>
          <option value="inventory">Inventory</option>
          <option value="rbac">RBAC</option>
          <option value="menu">Menu</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Resource</th>
                <th>IP Address</th>
                <th>Severity</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>Loading...</td></tr>
              ) : events.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>No events found.</td></tr>
              ) : (
                events.map(evt => (
                  <tr key={evt.id}>
                    <td className="whitespace-nowrap text-xs">{new Date(evt.occurred_at).toLocaleString()}</td>
                    <td className="text-xs">{evt.actor_type}:{evt.actor_id?.slice(0, 8)}</td>
                    <td className="text-xs font-medium">{evt.module}:{evt.action}</td>
                    <td className="text-xs">{evt.resource_type}:{evt.resource_id?.slice(0, 8)}</td>
                    <td className="text-xs font-mono">{evt.ip_address}</td>
                    <td>
                      {isSensitive(evt.action) ? (
                        <span className="badge badge-red flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Sensitive</span>
                      ) : (
                        <span className="badge badge-blue flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Normal</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function isSensitive(action: string): boolean {
  const sensitive = ['voided', 'cancelled', 'refunded', 'payin', 'payout', '86_triggered', 'self_approval_blocked'];
  return sensitive.some(s => action.includes(s));
}
