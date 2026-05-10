import React from 'react';
import { Shield, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export default function ComplianceTab() {
  const { data: outlets } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-brand border border-blue-500/30 bg-blue-500/5 p-4 flex gap-4">
        <Shield className="h-6 w-6 text-blue-400 shrink-0" />
        <div>
          <h4 className="text-sm font-semibold text-blue-100">FBR & PRA Integration</h4>
          <p className="mt-1 text-xs text-blue-300/80 leading-relaxed">
            Configure your POS to automatically report sales to the Federal Board of Revenue (FBR) or Provincial Revenue Authorities (PRA). 
            Each outlet requires a unique POS ID issued by the respective authority.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {outlets?.data.map((outlet) => (
          <div key={outlet.id} className="card p-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={outlet.fbr_enabled ? 'text-emerald-400' : 'text-slate-500'}>
                {outlet.fbr_enabled ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-100">{outlet.name}</h3>
                <p className="text-xs text-slate-500">ID: {outlet.fbr_pos_id || 'Not configured'}</p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase text-slate-500">Tax Authority</p>
                <p className="text-xs text-slate-300">{outlet.province === 'Punjab' ? 'PRA' : 'FBR'}</p>
              </div>
              <button className="btn btn-ghost btn-sm text-brand-400 hover:bg-brand-500/10 gap-2">
                Configure <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="card border-dashed border-slate-700 bg-transparent">
        <div className="card-body py-8 text-center">
          <p className="text-sm text-slate-500">Need help with FBR integration?</p>
          <button className="mt-4 text-xs font-semibold text-brand-400 hover:underline">
            View Integration Guide
          </button>
        </div>
      </div>
    </div>
  );
}
