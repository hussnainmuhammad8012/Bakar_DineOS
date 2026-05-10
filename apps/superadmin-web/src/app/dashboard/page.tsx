'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  Users, TrendingUp, AlertTriangle, CheckCircle2,
  Clock, Activity, ArrowUpRight, Loader2, FileText
} from 'lucide-react';

interface DashboardStats {
  totalClients: number;
  activeClients: number;
  trialClients: number;
  suspendedClients: number;
  newThisMonth: number;
  mrr: number;
  arr: number;
  totalOrders: number;
  totalBranches: number;
  onlineBranches: number;
  criticalOffline: number;
  recentActivity: Array<{
    id: number;
    actor_type: string;
    module: string;
    action: string;
    description: string;
    occurred_at: string;
    client_name?: string;
  }>;
}

function StatCard({
  label, value, sub, icon: Icon, color, loading,
}: {
  label: string; value: number | string; sub?: string;
  icon: React.ElementType; color: string; loading?: boolean;
}) {
  return (
    <div className="glass-panel p-6 flex items-start gap-4 hover:border-white/20 transition-all duration-300 group">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-1">{label}</p>
        {loading ? (
          <div className="h-8 w-16 bg-slate-800 rounded animate-pulse" />
        ) : (
          <p className="text-2xl font-bold text-white">{value}</p>
        )}
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
      <ArrowUpRight size={14} className="text-slate-600 group-hover:text-slate-400 transition-colors mt-1" />
    </div>
  );
}

function ActivityItem({ item }: { item: DashboardStats['recentActivity'][0] }) {
  const moduleColors: Record<string, string> = {
    auth: 'bg-blue-500/20 text-blue-400',
    clients: 'bg-emerald-500/20 text-emerald-400',
    feature_flags: 'bg-purple-500/20 text-purple-400',
    billing: 'bg-amber-500/20 text-amber-400',
  };
  const color = moduleColors[item.module] ?? 'bg-slate-700 text-slate-400';

  return (
    <div className="flex items-start gap-3 py-3 border-b border-white/5 last:border-0">
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${color}`}>
        {item.module}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-slate-300 truncate">{item.description || item.action}</p>
        {item.client_name && (
          <p className="text-xs text-slate-500">{item.client_name}</p>
        )}
      </div>
      <time className="text-[10px] text-slate-600 shrink-0 mt-0.5">
        {new Date(item.occurred_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
      </time>
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<DashboardStats>('/dashboard/stats'),
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Platform Overview</h1>
        <p className="text-sm text-slate-400 mt-1">Real-time metrics across all tenants</p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} />
          {(error as Error).message}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Platform MRR"
          value={`PKR ${(data?.mrr ?? 0).toLocaleString()}`}
          sub={`ARR: PKR ${(data?.arr ?? 0).toLocaleString()}`}
          icon={TrendingUp}
          color="bg-emerald-600"
          loading={isLoading}
        />
        <StatCard
          label="Order Volume"
          value={(data?.totalOrders ?? 0).toLocaleString()}
          sub="Total Platform Orders"
          icon={FileText}
          color="bg-blue-600"
          loading={isLoading}
        />
        <StatCard
          label="Fleet Status"
          value={`${data?.onlineBranches ?? 0} / ${data?.totalBranches ?? 0}`}
          sub="Online Branches"
          icon={Activity}
          color={data?.criticalOffline && data.criticalOffline > 0 ? "bg-red-600" : "bg-purple-600"}
          loading={isLoading}
        />
        <StatCard
          label="Total Clients"
          value={data?.totalClients ?? 0}
          sub="Active tenants"
          icon={Users}
          color="bg-indigo-600"
          loading={isLoading}
        />
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <div className="xl:col-span-2 glass-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Recent Activity</h2>
            <a href="/dashboard/audit" className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors">
              View all →
            </a>
          </div>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-slate-800/60 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : data?.recentActivity?.length ? (
            <div>
              {data.recentActivity.map((item) => (
                <ActivityItem key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-sm py-6 text-center">No activity yet</p>
          )}
        </div>

        {/* Quick Status */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Client Breakdown</h2>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-slate-800/60 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { label: 'Active', value: data?.activeClients ?? 0, color: 'bg-emerald-500' },
                { label: 'Trial', value: data?.trialClients ?? 0, color: 'bg-amber-500' },
                { label: 'Suspended', value: data?.suspendedClients ?? 0, color: 'bg-red-500' },
              ].map(({ label, value, color }) => {
                const total = data?.totalClients || 1;
                const pct = Math.round((value / total) * 100);
                return (
                  <div key={label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">{label}</span>
                      <span className="text-slate-300 font-semibold">{value} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-4 border-t border-white/5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Activity size={12} className="text-emerald-500" />
              Auto-refreshes every 30s
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
