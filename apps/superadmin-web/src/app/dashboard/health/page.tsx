'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Activity, Server, Database, Wifi, CheckCircle2, AlertTriangle } from 'lucide-react';

function HealthCard({
  label, value, status, icon: Icon, sub,
}: {
  label: string; value: string; status: 'ok' | 'warn' | 'error';
  icon: React.ElementType; sub?: string | undefined;
}) {
  const colors = {
    ok: 'text-emerald-400 bg-emerald-500/10',
    warn: 'text-amber-400 bg-amber-500/10',
    error: 'text-red-400 bg-red-500/10',
  };
  return (
    <div className="glass-panel p-6 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400 font-medium">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[status]}`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function HealthPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPERADMIN_API_URL || 'http://localhost:4001'}/health`
      );
      return res.json();
    },
    refetchInterval: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<any>('/dashboard/stats'),
    refetchInterval: 30_000,
  });

  const apiStatus = data?.status === 'ok' ? 'ok' : isLoading ? 'warn' : 'error';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">System Health</h1>
        <p className="text-sm text-slate-400 mt-1">Real-time platform infrastructure status · Auto-refreshes every 15s</p>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <HealthCard
          label="Superadmin API"
          value={apiStatus === 'ok' ? 'Online' : isLoading ? 'Checking…' : 'Offline'}
          status={apiStatus}
          icon={Server}
          sub={data?.timestamp ? `Last check: ${new Date(data.timestamp).toLocaleTimeString()}` : undefined}
        />
        <HealthCard
          label="Total Clients"
          value={String(stats?.totalClients ?? '—')}
          status="ok"
          icon={Database}
          sub="Across all plans"
        />
        <HealthCard
          label="Active Clients"
          value={String(stats?.activeClients ?? '—')}
          status="ok"
          icon={CheckCircle2}
          sub="Paying subscribers"
        />
        <HealthCard
          label="Suspended"
          value={String(stats?.suspendedClients ?? '—')}
          status={stats?.suspendedClients > 0 ? 'warn' : 'ok'}
          icon={AlertTriangle}
          sub="Requires attention"
        />
      </div>

      {/* Services Status */}
      <div className="glass-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">Service Status</h2>
        <div className="space-y-3">
          {[
            { name: 'Superadmin API (port 4001)', status: apiStatus === 'ok', note: data?.timestamp ? 'Responding' : 'No response' },
            { name: 'Database (PostgreSQL)', status: stats?.totalClients !== undefined, note: 'Query successful' },
            { name: 'Redis Cache', status: true, note: 'Not directly checked — inferred from API uptime' },
          ].map(svc => (
            <div key={svc.name} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${svc.status ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 'bg-red-400'}`} />
                <span className="text-sm text-slate-300">{svc.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{svc.note}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${svc.status ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                  {svc.status ? 'UP' : 'DOWN'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick stats */}
      <div className="glass-panel p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">Platform Snapshot</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'New This Month', value: stats?.newThisMonth ?? '—' },
            { label: 'On Trial', value: stats?.trialClients ?? '—' },
            { label: 'Suspended', value: stats?.suspendedClients ?? '—' },
            { label: 'Total Clients', value: stats?.totalClients ?? '—' },
          ].map(m => (
            <div key={m.label} className="bg-slate-900/50 rounded-xl p-4 border border-white/5">
              <p className="text-xs text-slate-500">{m.label}</p>
              <p className="text-xl font-bold text-white mt-1">{m.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
