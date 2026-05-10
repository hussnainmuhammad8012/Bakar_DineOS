'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Shield, ToggleLeft, ToggleRight, AlertTriangle, Check } from 'lucide-react';

const COMPLIANCE_FLAGS = [
  { key: 'fbr_compliance',   label: 'FBR (Federal)', desc: 'Enables FBR POS Integration v3 for invoice submission across Pakistan.' },
  { key: 'pra_compliance',   label: 'PRA (Punjab)',   desc: 'Punjab Revenue Authority — required for Punjab-based outlets.' },
  { key: 'srb_compliance',   label: 'SRB (Sindh)',    desc: 'Sindh Revenue Board — required for Sindh-based outlets.' },
  { key: 'kpra_compliance',  label: 'KPRA (KPK)',     desc: 'KPK Revenue Authority — required for KPK-based outlets.' },
  { key: 'bra_compliance',   label: 'BRA (Balochistan)', desc: 'Balochistan Revenue Authority.' },
];

const OTHER_FLAGS = [
  { key: 'inventory',        label: 'Inventory & Recipe', desc: 'Full FIFO/WAVG stock tracking + recipe deduction.' },
  { key: 'loyalty',          label: 'Loyalty Program',    desc: 'Points, tiers, rewards, campaigns.' },
  { key: 'reviews',          label: 'Customer Reviews',   desc: 'Review forms, response browser, aggregated insights.' },
  { key: 'delivery',         label: 'Delivery',           desc: 'Own fleet + third-party platform integrations.' },
  { key: 'whatsapp_notifications', label: 'WhatsApp Notifications', desc: 'Alerts via WhatsApp business API.' },
];

import { api } from '@/lib/api';

async function fetchFlags(clientId: string) {
  return api.get<any>(`/clients/${clientId}/flags`);
}

async function setFlag(clientId: string, flag: string, is_enabled: boolean, reason?: string) {
  return api.patch(`/clients/${clientId}/flags`, { flag, is_enabled, reason });
}

function FlagRow({
  flagKey, label, desc, currentValue, onToggle, saving,
}: {
  flagKey: string; label: string; desc: string;
  currentValue: boolean; onToggle: (flag: string, val: boolean) => void; saving: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleClick = () => {
    if (!currentValue) {
      // Enabling — show confirm
      setConfirmOpen(true);
    } else {
      onToggle(flagKey, false);
    }
  };

  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-400" />
          <span className="font-semibold text-slate-200">{label}</span>
          {currentValue ? (
            <span className="rounded-full bg-emerald-900/40 px-2 py-0.5 text-xs font-medium text-emerald-400">ENABLED</span>
          ) : (
            <span className="rounded-full bg-slate-700/60 px-2 py-0.5 text-xs font-medium text-slate-500">DISABLED</span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-400">{desc}</p>

        {confirmOpen && !currentValue && (
          <div className="mt-3 rounded-lg border border-yellow-800/40 bg-yellow-900/20 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-yellow-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-yellow-300">Enable compliance module?</p>
                <p className="text-xs text-yellow-500 mt-1">
                  Once enabled, every paid order will be submitted to the tax authority.
                  Historical orders will NOT be retroactively submitted.
                </p>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => { onToggle(flagKey, true); setConfirmOpen(false); }}
                    className="flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3 w-3" /> Confirm Enable
                  </button>
                  <button
                    onClick={() => setConfirmOpen(false)}
                    className="rounded bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <button
        onClick={handleClick}
        disabled={saving}
        className="shrink-0 text-slate-400 hover:text-slate-200 disabled:opacity-50"
        title={currentValue ? 'Disable' : 'Enable'}
      >
        {currentValue
          ? <ToggleRight className="h-8 w-8 text-emerald-400" />
          : <ToggleLeft className="h-8 w-8" />}
      </button>
    </div>
  );
}

export default function ClientFlagsPage({ clientId }: { clientId: string }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const { data } = useQuery({
    queryKey: ['client-flags', clientId],
    queryFn: () => fetchFlags(clientId),
  });

  const flagMap: Record<string, boolean> = {};
  for (const override of data?.overrides ?? []) {
    flagMap[override.flag_name] = override.is_enabled;
  }

  const handleToggle = async (flag: string, val: boolean) => {
    setSaving(true);
    try {
      await setFlag(clientId, flag, val, val ? 'Enabled by superadmin' : 'Disabled by superadmin');
      qc.invalidateQueries({ queryKey: ['client-flags', clientId] });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-slate-100">Compliance Flags</h2>
        <p className="mt-1 text-sm text-slate-400">
          These flags are <strong>OFF by default</strong>. Only enable them for clients
          who are registered with the respective tax authority and have provided their credentials.
          The system works perfectly without any of these enabled.
        </p>
      </div>

      <div className="space-y-3">
        {COMPLIANCE_FLAGS.map(f => (
          <FlagRow
            key={f.key}
            flagKey={f.key}
            label={f.label}
            desc={f.desc}
            currentValue={flagMap[f.key] ?? false}
            onToggle={handleToggle}
            saving={saving}
          />
        ))}
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-100">Feature Flags</h2>
        <p className="mt-1 text-sm text-slate-400">
          Core features. Some are ON by default depending on the plan.
        </p>
      </div>

      <div className="space-y-3">
        {OTHER_FLAGS.map(f => (
          <FlagRow
            key={f.key}
            flagKey={f.key}
            label={f.label}
            desc={f.desc}
            currentValue={flagMap[f.key] ?? false}
            onToggle={handleToggle}
            saving={saving}
          />
        ))}
      </div>
    </div>
  );
}
