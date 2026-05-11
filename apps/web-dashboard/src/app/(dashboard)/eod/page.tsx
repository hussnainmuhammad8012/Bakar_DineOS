'use client';
/**
 * D-013 — End of Day (EOD) / Z-Report
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { FileText, CheckCircle, AlertTriangle, TrendingUp, RefreshCw } from 'lucide-react';

interface ZReport {
  id: string;
  outlet_id: string;
  business_day_id: string;
  total_sales: number;
  total_refunds: number;
  total_voids: number;
  total_cancels: number;
  cash_expected: number;
  cash_actual: number;
  variance: number;
  status: 'generated' | 'signed_off';
  generated_at: string;
  signed_off_at: string | null;
  signed_off_by: string | null;
}

export default function EodPage() {
  const qc = useQueryClient();
  const [selectedOutlet, setSelectedOutlet] = useState('');
  const [businessDayId, setBusinessDayId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eod', 'reports'],
    queryFn: () => apiClient.get<{ data: ZReport[] }>('/eod/reports'),
  });

  const generate = useMutation({
    mutationFn: () => apiClient.post('/eod/generate', { outlet_id: selectedOutlet, business_day_id: businessDayId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['eod'] }),
  });

  const signOff = useMutation({
    mutationFn: (id: string) => apiClient.post('/eod/sign-off', { z_report_id: id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['eod'] }),
  });

  const reports = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>End of Day</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Z-Reports, sign-offs, and daily reconciliation.</p>
      </div>

      <div className="card card-body flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Outlet ID</label>
          <input className="input" placeholder="Outlet UUID" value={selectedOutlet} onChange={e => setSelectedOutlet(e.target.value)} />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Business Day ID</label>
          <input className="input" placeholder="Business Day UUID" value={businessDayId} onChange={e => setBusinessDayId(e.target.value)} />
        </div>
        <button
          onClick={() => generate.mutate()}
          disabled={!selectedOutlet || !businessDayId}
          className="btn btn-primary"
        >
          <RefreshCw className="h-4 w-4" /> Generate Z-Report
        </button>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-brand" />)
        ) : reports.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>No Z-Reports found.</p>
        ) : (
          reports.map(r => (
            <div key={r.id} className="card card-body">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-brand" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
                    <FileText className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>Z-Report</h3>
                      {r.status === 'signed_off' ? (
                        <span className="badge badge-green flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Signed Off</span>
                      ) : (
                        <span className="badge badge-yellow flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Generated</span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      {new Date(r.generated_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Sales</p>
                    <p className="font-semibold" style={{ color: 'var(--color-text)' }}>PKR {Number(r.total_sales).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Refunds</p>
                    <p className="font-semibold" style={{ color: 'var(--color-danger)' }}>PKR {Number(r.total_refunds).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Cash Variance</p>
                    <p className="font-semibold" style={{ color: Number(r.variance) === 0 ? 'var(--color-success)' : 'var(--color-warning)' }}>
                      PKR {Number(r.variance).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Voids</p>
                    <p className="font-semibold" style={{ color: 'var(--color-text)' }}>PKR {Number(r.total_voids).toLocaleString()}</p>
                  </div>
                </div>

                {r.status !== 'signed_off' && (
                  <button onClick={() => signOff.mutate(r.id)} className="btn btn-primary btn-sm">
                    <CheckCircle className="h-4 w-4" /> Sign Off
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
