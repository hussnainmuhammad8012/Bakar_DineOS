'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ArrowLeft, ArrowRight, Check, Loader2, AlertTriangle, Building2 } from 'lucide-react';

const STEPS = ['Business Info', 'Architecture', 'Plan', 'Confirm'];

const ARCH_OPTIONS = [
  {
    value: 'A_single_owner',
    label: 'Single Owner',
    desc: 'One owner controls all branches. Ideal for family-run restaurant chains.',
    icon: '👤',
  },
  {
    value: 'B_partnership',
    label: 'Partnership',
    desc: 'Multiple partners share ownership with configurable profit splits.',
    icon: '🤝',
  },
  {
    value: 'C_franchise',
    label: 'Franchise',
    desc: 'HQ + franchisee model with royalty tracking and centralised menu push.',
    icon: '🏢',
  },
];

export default function NewClientPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    legalName: '',
    displayName: '',
    brandName: '',
    contactEmail: '',
    contactPhone: '',
    ntn: '',
    province: '',
    architecture: 'A_single_owner',
    subscriptionPlanId: '',
  });

  const { data: plansData } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get<{ data: any[] }>('/plans'),
  });

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/clients', {
        legalName: form.legalName,
        displayName: form.displayName || form.legalName,
        brandName: form.brandName || form.legalName,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        ntn: form.ntn || undefined,
        province: form.province || undefined,
        architecture: form.architecture.charAt(0), // 'A', 'B', or 'C'
        subscriptionPlanId: form.subscriptionPlanId,
      }),
    onSuccess: (data: any) => {
      router.push(`/dashboard/clients/${data.tenantId}`);
    },
  });

  const update = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  const canNext = () => {
    if (step === 0) return form.legalName && form.contactEmail;
    if (step === 1) return !!form.architecture;
    if (step === 2) return !!form.subscriptionPlanId;
    return true;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push('/dashboard/clients')}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Provision New Client</h1>
          <p className="text-sm text-slate-400 mt-0.5">Onboard a new restaurant group to the platform</p>
        </div>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-0">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center flex-1 last:flex-none">
            <div className={`flex items-center gap-2 ${i < step ? 'cursor-pointer' : ''}`} onClick={() => i < step && setStep(i)}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                i < step
                  ? 'bg-emerald-500 text-white'
                  : i === step
                  ? 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400'
                  : 'bg-slate-800 border border-slate-700 text-slate-500'
              }`}>
                {i < step ? <Check size={12} /> : i + 1}
              </div>
              <span className={`text-xs font-medium ${i === step ? 'text-slate-200' : 'text-slate-500'}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-px mx-3 ${i < step ? 'bg-emerald-500/40' : 'bg-slate-800'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <div className="glass-panel p-8 space-y-5">
        {/* Step 0: Business Info */}
        {step === 0 && (
          <>
            <h2 className="text-lg font-semibold text-white">Business Information</h2>
            <Field label="Legal Business Name *" required>
              <input className="glass-input" value={form.legalName} onChange={e => update('legalName', e.target.value)} placeholder="e.g. Junaid Traders Pvt. Ltd." />
            </Field>
            <Field label="Brand Name *" required>
              <input className="glass-input" value={form.brandName} onChange={e => update('brandName', e.target.value)} placeholder="e.g. Burger Lab, Howdy, OPTP" />
            </Field>
            <Field label="Billing / Contact Email *" required>
              <input type="email" className="glass-input" value={form.contactEmail} onChange={e => update('contactEmail', e.target.value)} placeholder="billing@restaurant.pk" />
            </Field>
            <Field label="Contact Phone">
              <input className="glass-input" value={form.contactPhone} onChange={e => update('contactPhone', e.target.value)} placeholder="+92 300 1234567" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="NTN (Optional)">
                <input className="glass-input" value={form.ntn} onChange={e => update('ntn', e.target.value)} placeholder="1234567-8" />
              </Field>
              <Field label="Province">
                <select className="glass-input" value={form.province} onChange={e => update('province', e.target.value)}>
                  <option value="">Select Province</option>
                  {['Punjab', 'Sindh', 'KPK', 'Balochistan', 'Islamabad'].map(p => (
                    <option key={p} value={p.toLowerCase()}>{p}</option>
                  ))}
                </select>
              </Field>
            </div>
          </>
        )}

        {/* Step 1: Architecture */}
        {step === 1 && (
          <>
            <h2 className="text-lg font-semibold text-white">Business Architecture</h2>
            <p className="text-sm text-slate-400">Select the ownership model. This determines profit-sharing, reporting, and feature availability.</p>
            <div className="space-y-3 mt-2">
              {ARCH_OPTIONS.map(opt => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-4 p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                    form.architecture === opt.value
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-white/10 hover:border-white/20 bg-white/3'
                  }`}
                >
                  <input
                    type="radio"
                    name="arch"
                    value={opt.value}
                    checked={form.architecture === opt.value}
                    onChange={() => update('architecture', opt.value)}
                    className="mt-1 accent-emerald-500"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span>{opt.icon}</span>
                      <p className="font-semibold text-slate-200">{opt.label}</p>
                    </div>
                    <p className="text-sm text-slate-400 mt-0.5">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </>
        )}

        {/* Step 2: Plan */}
        {step === 2 && (
          <>
            <h2 className="text-lg font-semibold text-white">Subscription Plan</h2>
            <div className="space-y-3">
              {plansData?.data.map((plan: any) => (
                <label
                  key={plan.id}
                  className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${
                    form.subscriptionPlanId === plan.id
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-white/10 hover:border-white/20 bg-white/3'
                  }`}
                >
                  <input
                    type="radio"
                    name="plan"
                    value={plan.id}
                    checked={form.subscriptionPlanId === plan.id}
                    onChange={() => update('subscriptionPlanId', plan.id)}
                    className="accent-emerald-500"
                  />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-200">{plan.display_name}</p>
                    {plan.description && <p className="text-xs text-slate-400">{plan.description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-emerald-400">PKR {Number(plan.base_price_pkr).toLocaleString()}</p>
                    <p className="text-[10px] text-slate-500">/{plan.default_billing_cycle}</p>
                  </div>
                </label>
              ))}
              {!plansData?.data.length && (
                <p className="text-slate-500 text-center py-8">
                  No plans configured yet. <a href="/dashboard/plans" className="text-emerald-400 hover:underline">Create a plan first.</a>
                </p>
              )}
            </div>
          </>
        )}

        {/* Step 3: Confirm */}
        {step === 3 && (
          <>
            <h2 className="text-lg font-semibold text-white">Confirm Provisioning</h2>
            <div className="space-y-3 bg-slate-800/40 rounded-xl p-5 border border-white/5">
              <SummaryRow label="Business" value={form.legalName} />
              <SummaryRow label="Brand" value={form.brandName || form.legalName} />
              <SummaryRow label="Email" value={form.contactEmail} />
              <SummaryRow label="Phone" value={form.contactPhone || '—'} />
              <SummaryRow label="Architecture" value={ARCH_OPTIONS.find(a => a.value === form.architecture)?.label || ''} />
              <SummaryRow label="Plan" value={plansData?.data.find((p: any) => p.id === form.subscriptionPlanId)?.display_name || '—'} />
            </div>
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs">
              ⚠️ This will immediately create the client account, provision a main outlet, generate a license key, and send the welcome email (if email service is configured).
            </div>

            {mutation.error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle size={14} /> {(mutation.error as Error).message}
              </div>
            )}
          </>
        )}
      </div>

      {/* Navigation */}
      <div className="flex justify-between">
        <button
          onClick={() => setStep(s => s - 1)}
          disabled={step === 0}
          className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 disabled:opacity-40 hover:bg-slate-700 text-sm font-medium transition-all flex items-center gap-2"
        >
          <ArrowLeft size={15} /> Back
        </button>
        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canNext()}
            className="btn-premium flex items-center gap-2"
          >
            Next <ArrowRight size={15} />
          </button>
        ) : (
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="btn-premium flex items-center gap-2"
          >
            {mutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <><Building2 size={15} /> Provision Client</>}
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
        {label}
      </label>
      {children}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-slate-200">{value}</span>
    </div>
  );
}
