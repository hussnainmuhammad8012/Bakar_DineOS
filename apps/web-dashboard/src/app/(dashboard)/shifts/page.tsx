'use client';
/**
 * D-005 — Shift Management
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Clock, Users, CheckCircle, XCircle, Calendar } from 'lucide-react';

interface ShiftSession {
  id: string;
  user_id: string;
  user_name: string;
  outlet_id: string;
  outlet_name: string;
  started_at: string;
  ended_at: string | null;
  role: string;
}

export default function ShiftsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'active' | 'closed'>('active');

  const { data, isLoading } = useQuery({
    queryKey: ['shifts', filter],
    queryFn: () => apiClient.get<{ staff: ShiftSession[] }>(`/shifts/active`),
  });

  const endShift = useMutation({
    mutationFn: (id: string) => apiClient.post(`/shifts/${id}/end`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shifts'] }),
  });

  const staff = data?.staff ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Shifts</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Manage staff clock-in/out and shift schedules.</p>
        </div>
        <div className="flex gap-2">
          {(['active', 'closed', 'all'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)} className={filter === f ? 'btn btn-primary' : 'btn btn-ghost'}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card card-body">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
            <div>
              <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Active Staff</p>
              <p className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>{staff.length}</p>
            </div>
          </div>
        </div>
        <div className="card card-body">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5" style={{ color: 'var(--color-warning)' }} />
            <div>
              <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Avg Shift Duration</p>
              <p className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>—</p>
            </div>
          </div>
        </div>
        <div className="card card-body">
          <div className="flex items-center gap-3">
            <Calendar className="h-5 w-5" style={{ color: 'var(--color-success)' }} />
            <div>
              <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Shifts Today</p>
              <p className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>{staff.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Outlet</th>
                <th>Role</th>
                <th>Started</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>Loading...</td></tr>
              ) : staff.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>No active shifts.</td></tr>
              ) : (
                staff.map(s => (
                  <tr key={s.id}>
                    <td className="font-medium" style={{ color: 'var(--color-text)' }}>{s.user_name}</td>
                    <td style={{ color: 'var(--color-text-muted)' }}>{s.outlet_name}</td>
                    <td><span className="badge badge-blue capitalize">{s.role}</span></td>
                    <td style={{ color: 'var(--color-text-muted)' }}>{new Date(s.started_at).toLocaleString()}</td>
                    <td>
                      {!s.ended_at ? (
                        <span className="badge badge-green flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Active</span>
                      ) : (
                        <span className="badge badge-gray flex items-center gap-1"><XCircle className="h-3 w-3" /> Closed</span>
                      )}
                    </td>
                    <td className="text-right">
                      {!s.ended_at && (
                        <button onClick={() => endShift.mutate(s.id)} className="btn btn-danger btn-sm">End Shift</button>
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
