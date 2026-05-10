'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import ClientFlagsPanel from '@/components/ClientFlagsPanel';
import ClientThemePanel from '@/components/ClientThemePanel';
import {
  ArrowLeft, Building2, Mail, Phone, MapPin, CheckCircle2,
  Clock, XCircle, AlertTriangle, Server, Key, FileText,
  Shield, ChevronRight, Loader2, ToggleLeft, ToggleRight,
  Palette
} from 'lucide-react';

const ARCH_LABELS: Record<string, string> = {
  A_single_owner: 'Single Owner (Arch A)',
  B_partnership:  'Partnership (Arch B)',
  C_franchise:    'Franchise (Arch C)',
};

const STATUS_COLORS: Record<string, string> = {
  active:     'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  trial:      'bg-amber-500/15 text-amber-400 border-amber-500/30',
  onboarding: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  suspended:  'bg-red-500/15 text-red-400 border-red-500/30',
  cancelled:  'bg-slate-700 text-slate-500 border-slate-600/30',
};

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 ${
        active ? 'bg-emerald-500/15 text-emerald-400' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {label}
    </button>
  );
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'outlets' | 'devices' | 'flags' | 'theme' | 'audit'>('overview');
  const [statusModal, setStatusModal] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [reason, setReason] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['client-detail', id],
    queryFn: () => api.get<any>(`/clients/${id}`),
    enabled: !!id,
  });

  const statusMutation = useMutation({
    mutationFn: () => api.patch(`/clients/${id}/status`, { status: newStatus, reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-detail', id] });
      setStatusModal(false);
      setReason('');
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 size={28} className="animate-spin text-emerald-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2">
        <AlertTriangle size={16} /> {(error as Error)?.message || 'Client not found'}
      </div>
    );
  }

  const { client, outlets, devices, invoices, auditLogs } = data;
  const statusColor = STATUS_COLORS[client.status] ?? STATUS_COLORS.cancelled!;

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.push('/dashboard/clients')}
          className="mt-1 p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-white">{client.legal_name}</h1>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusColor}`}>
              {client.status}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">
            {ARCH_LABELS[client.ownership_arch]} · {client.plan_name || 'No Plan'} · {client.province || 'N/A'}
          </p>
        </div>

        {/* Status change */}
        <div className="flex gap-2 shrink-0">
          {client.status !== 'suspended' && (
            <button
              onClick={() => { setNewStatus('suspended'); setStatusModal(true); }}
              className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold hover:bg-red-500/20 transition-all"
            >
              Suspend
            </button>
          )}
          {client.status === 'suspended' && (
            <button
              onClick={() => { setNewStatus('active'); setStatusModal(true); }}
              className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-all"
            >
              Reactivate
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/5 pb-2">
        {(['overview', 'outlets', 'devices', 'flags', 'theme', 'audit'] as const).map(t => (
          <TabBtn key={t} label={t.charAt(0).toUpperCase() + t.slice(1)} active={tab === t} onClick={() => setTab(t)} />
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <div className="glass-panel p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Contact Info</h2>
              <InfoRow icon={<Mail size={15} />} label="Billing Email" value={client.billing_email} />
              <InfoRow icon={<Mail size={15} />} label="Contact Email" value={client.primary_contact_email} />
              <InfoRow icon={<Phone size={15} />} label="Contact Phone" value={client.primary_contact_phone} />
              <InfoRow icon={<MapPin size={15} />} label="Province" value={client.province || '—'} />
              <InfoRow icon={<Building2 size={15} />} label="NTN" value={client.ntn || '—'} />
              <InfoRow icon={<Shield size={15} />} label="STRN" value={client.strn || '—'} />
            </div>

            <div className="glass-panel p-6 space-y-4 border-l-4 border-l-amber-500/50">
              <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Shield size={14} className="text-amber-500" />
                Billing & Capacity Overrides
              </h3>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500">Custom Base Price (PKR)</label>
                    <input 
                      type="number"
                      className="glass-input h-9 text-xs" 
                      defaultValue={client.custom_pricing_pkr || ''} 
                      onBlur={(e) => {
                        const val = e.target.value;
                        api.patch(`/clients/${id}/subscription`, { customPricingPkr: val || null });
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500">Max Branches Override</label>
                    <input 
                      type="number"
                      className="glass-input h-9 text-xs" 
                      defaultValue={client.max_branches_override || ''} 
                      onBlur={(e) => {
                        const val = e.target.value;
                        api.patch(`/clients/${id}/subscription`, { maxBranchesOverride: val || null });
                      }}
                    />
                  </div>
                </div>
                <p className="text-[10px] text-amber-500/70 bg-amber-500/5 p-2 rounded border border-amber-500/10 italic">
                  * Overrides here bypass default plan settings for this specific client.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="glass-panel p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Subscription</h2>
              <InfoRow icon={<CheckCircle2 size={15} />} label="Plan" value={client.plan_name || '—'} />
              <InfoRow icon={<Clock size={15} />} label="Sub Status" value={client.subscription_status} />
              <InfoRow icon={<Server size={15} />} label="Outlets" value={String(outlets.length)} />
              <InfoRow icon={<Key size={15} />} label="Active Devices" value={String(devices.length)} />
              <InfoRow icon={<FileText size={15} />} label="Demo Account" value={client.is_demo ? 'Yes' : 'No'} />
              <InfoRow icon={<Clock size={15} />} label="Joined" value={new Date(client.created_at).toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })} />
            </div>
          </div>

          {/* Recent Invoices */}
          {invoices.length > 0 && (
            <div className="lg:col-span-2 glass-panel p-6">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">Recent Invoices</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-left">
                    <th className="pb-2 text-xs text-slate-500">Invoice #</th>
                    <th className="pb-2 text-xs text-slate-500">Period</th>
                    <th className="pb-2 text-xs text-slate-500">Total</th>
                    <th className="pb-2 text-xs text-slate-500">Status</th>
                    <th className="pb-2 text-xs text-slate-500">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv: any) => (
                    <tr key={inv.id} className="border-b border-white/5">
                      <td className="py-2 text-slate-300 font-mono text-xs">{inv.invoice_number}</td>
                      <td className="py-2 text-slate-400 text-xs">{inv.period_start} → {inv.period_end}</td>
                      <td className="py-2 text-slate-200 font-semibold">PKR {Number(inv.total_pkr).toLocaleString()}</td>
                      <td className="py-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${inv.status === 'paid' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2 text-xs text-slate-500">{inv.due_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Outlets Tab */}
      {tab === 'outlets' && (
        <div className="glass-panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left">
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Outlet</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Brand</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">City</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Devices</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Status</th>
              </tr>
            </thead>
            <tbody>
              {outlets.map((o: any) => (
                <tr key={o.id} className="border-b border-white/5 hover:bg-white/3">
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-200">{o.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{o.code}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-400">{o.brand_name}</td>
                  <td className="px-5 py-3 text-slate-400">{o.city}, {o.province}</td>
                  <td className="px-5 py-3 text-slate-300">{o.device_count}</td>
                  <td className="px-5 py-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[o.status] || STATUS_COLORS.cancelled}`}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!outlets.length && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">No outlets yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Devices Tab */}
      {tab === 'devices' && (
        <div className="glass-panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left">
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Device</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Outlet</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Kind</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">OS</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Last Seen</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Active</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d: any) => (
                <tr key={d.id} className="border-b border-white/5 hover:bg-white/3">
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-200">{d.device_label}</p>
                    <p className="text-[10px] text-slate-600 font-mono truncate max-w-[160px]">{d.id}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-400">{d.outlet_name}</td>
                  <td className="px-5 py-3">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">{d.device_kind}</span>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500">{d.os_name} {d.os_version}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {d.last_seen_at ? new Date(d.last_seen_at).toLocaleString('en-PK') : '—'}
                  </td>
                  <td className="px-5 py-3">
                    {d.is_active
                      ? <CheckCircle2 size={14} className="text-emerald-400" />
                      : <XCircle size={14} className="text-slate-600" />
                    }
                  </td>
                </tr>
              ))}
              {!devices.length && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">No devices registered</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Feature Flags Tab */}
      {tab === 'flags' && (
        <ClientFlagsPanel clientId={id as string} />
      )}

      {/* Theme Tab */}
      {tab === 'theme' && (
        <ClientThemePanel clientId={id as string} />
      )}

      {/* Audit Tab */}
      {tab === 'audit' && (
        <div className="glass-panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left">
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Time</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Module</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Action</th>
                <th className="px-5 py-3 text-xs text-slate-400 uppercase">Description</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((a: any) => (
                <tr key={a.id} className="border-b border-white/5 hover:bg-white/3">
                  <td className="px-5 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(a.occurred_at).toLocaleString('en-PK')}
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                      {a.module}
                    </span>
                  </td>
                  <td className="px-5 py-2.5 text-xs text-slate-300">{a.action}</td>
                  <td className="px-5 py-2.5 text-xs text-slate-500">{a.description || '—'}</td>
                </tr>
              ))}
              {!auditLogs.length && (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-slate-500">No audit logs</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Status Modal */}
      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-6 w-full max-w-md mx-4 space-y-4">
            <h2 className="text-lg font-bold text-white capitalize">
              {newStatus === 'suspended' ? '⚠️ Suspend Client' : '✅ Reactivate Client'}
            </h2>
            <p className="text-sm text-slate-400">
              {newStatus === 'suspended'
                ? 'This will block all API access for this client immediately.'
                : 'This will restore full platform access for this client.'}
            </p>
            <div>
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Reason (required)
              </label>
              <textarea
                value={reason}
                onChange={e => setReason(e.target.value)}
                rows={3}
                placeholder="Explain why…"
                className="glass-input mt-1.5 resize-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                disabled={!reason.trim() || statusMutation.isPending}
                onClick={() => statusMutation.mutate()}
                className={`btn-premium flex-1 ${newStatus === 'suspended' ? 'bg-red-600 hover:bg-red-500' : ''}`}
              >
                {statusMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Confirm'}
              </button>
              <button
                onClick={() => { setStatusModal(false); setReason(''); }}
                className="flex-1 px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 text-sm font-medium transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      {icon && <span className="text-slate-500">{icon}</span>}
      <span className={`text-xs text-slate-500 ${icon ? 'w-28' : 'w-32'} shrink-0`}>{label}</span>
      <span className="text-sm text-slate-200 font-medium">{value}</span>
    </div>
  );
}
