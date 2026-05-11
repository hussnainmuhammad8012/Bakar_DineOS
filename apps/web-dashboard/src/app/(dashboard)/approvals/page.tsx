'use client';
/**
 * D-012 — Manager Approval Queue
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Check, X, Clock } from 'lucide-react';

interface ApprovalItem {
  id: string;
  type: 'void' | 'refund' | 'discount' | 'payout' | 'stock_adjustment';
  status: 'pending' | 'approved' | 'rejected';
  requester_name: string;
  amount?: number;
  reason: string;
  created_at: string;
}

export default function ApprovalsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('pending');

  const { data, isLoading } = useQuery({
    queryKey: ['approvals', filter],
    queryFn: () => apiClient.get<{ items: ApprovalItem[] }>(`/manager/approval-queue?status=${filter}`),
  });

  const decide = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      apiClient.post(`/manager/approval-queue/${id}`, { action, reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['approvals'] }),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Approvals</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Review and action pending requests.</p>
      </div>

      <div className="flex gap-2">
        {(['pending', 'approved', 'rejected'] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={filter === s ? 'btn btn-primary' : 'btn btn-ghost'}
          >
            {s === 'pending' && <Clock className="h-4 w-4" />}
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-brand" />)
        ) : items.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>No {filter} items.</p>
        ) : (
          items.map(item => (
            <div key={item.id} className="card card-body flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="badge capitalize" style={{
                    backgroundColor: item.type === 'void' ? 'rgba(220,53,69,0.15)' : item.type === 'refund' ? 'rgba(255,193,7,0.15)' : 'rgba(26,115,232,0.15)',
                    color: item.type === 'void' ? 'var(--color-danger)' : item.type === 'refund' ? 'var(--color-warning)' : 'var(--color-primary)'
                  }}>{item.type.replace('_', ' ')}</span>
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>by {item.requester_name}</span>
                </div>
                <p className="mt-1 text-sm" style={{ color: 'var(--color-text)' }}>{item.reason}</p>
                {item.amount && <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>PKR {item.amount.toLocaleString('en-PK')}</p>}
              </div>
              {filter === 'pending' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => decide.mutate({ id: item.id, action: 'approve' })}
                    className="btn btn-primary btn-sm"
                  >
                    <Check className="h-4 w-4" /> Approve
                  </button>
                  <button
                    onClick={() => decide.mutate({ id: item.id, action: 'reject', reason: 'Manager rejected' })}
                    className="btn btn-danger btn-sm"
                  >
                    <X className="h-4 w-4" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
