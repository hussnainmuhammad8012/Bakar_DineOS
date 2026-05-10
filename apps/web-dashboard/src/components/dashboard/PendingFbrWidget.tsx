'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Shield } from 'lucide-react';
import Link from 'next/link';

export default function PendingFbrWidget() {
  const { data } = useQuery({
    queryKey: ['compliance', 'fbr', 'pending'],
    queryFn: () => apiClient.get<{ count: number; retry_failed: number }>('/compliance/fbr/summary'),
  });
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Pending FBR Submissions</span>
        <Link href="/compliance" className="text-xs text-brand-400 hover:text-brand-300">View queue</Link>
      </div>
      <div className="card-body flex items-center gap-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-yellow-600/40 bg-yellow-900/20">
          <Shield className="h-6 w-6 text-yellow-400" />
        </div>
        <div>
          <p className="text-3xl font-bold tabular-nums text-slate-50">{data?.count ?? '—'}</p>
          <p className="text-xs text-slate-400">invoices pending</p>
          {(data?.retry_failed ?? 0) > 0 && (
            <p className="mt-1 text-xs text-red-400">{data?.retry_failed} failed — manual action needed</p>
          )}
        </div>
      </div>
    </div>
  );
}
