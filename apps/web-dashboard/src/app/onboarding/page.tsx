'use client';
/**
 * New-Tenant Onboarding Wizard — D-014
 *
 * 7-step flow for a freshly provisioned client.
 * Cannot skip steps. Resumable if browser closes mid-flow (localStorage).
 *
 * Steps:
 *   1. Forced password change
 *   2. NTN/STRN + FBR toggle
 *   3. Create first brand + outlet
 *   4. Add menu items (form or CSV)
 *   5. Add first cashier with PIN
 *   6. Download POS installer + license key
 *   7. Completion
 */
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const STEPS = [
  { id: 1, title: 'Change Password', icon: '🔑' },
  { id: 2, title: 'Tax Registration', icon: '🧾' },
  { id: 3, title: 'Brand & Outlet', icon: '🏪' },
  { id: 4, title: 'Menu Items', icon: '🍽️' },
  { id: 5, title: 'First Cashier', icon: '👤' },
  { id: 6, title: 'POS Setup', icon: '🖥️' },
  { id: 7, title: 'Go Live!', icon: '🚀' },
] as const;

type StepId = (typeof STEPS)[number]['id'];
const STORAGE_KEY = 'dine-os-onboarding-step';

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<StepId>(1);
  const [completedSteps, setCompletedSteps] = useState<Set<StepId>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const { step, completed } = JSON.parse(saved);
        if (step >= 1 && step <= 7) setCurrentStep(step as StepId);
        if (Array.isArray(completed)) setCompletedSteps(new Set(completed));
      }
    } catch {}
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ step: currentStep, completed: [...completedSteps] }));
  }, [currentStep, completedSteps]);

  function advance() {
    setCompletedSteps((prev) => new Set([...prev, currentStep]));
    if (currentStep < 7) setCurrentStep((s) => (s + 1) as StepId);
    else { localStorage.removeItem(STORAGE_KEY); router.push('/'); }
    setError('');
  }

  const progressPct = (completedSteps.size / 7) * 100;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background, #0F1117)', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 16px', fontFamily: 'var(--font-sans, Inter, sans-serif)' }}>
      <div style={{ marginBottom: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 8 }}>🍽️</div>
        <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--foreground, #F0F2F8)' }}>Dine-OS</div>
        <div style={{ fontSize: 13, color: 'var(--muted-foreground, #8891AA)', marginTop: 4 }}>Restaurant Management Platform</div>
      </div>

      <div style={{ width: '100%', maxWidth: 640, marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground, #F0F2F8)' }}>Setup Progress</span>
          <span style={{ fontSize: 13, color: 'var(--muted-foreground, #8891AA)' }}>{completedSteps.size}/7 steps</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progressPct}%`, background: '#1F7A4D', borderRadius: 3, transition: 'width 400ms ease' }} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 32, flexWrap: 'wrap', justifyContent: 'center' }}>
        {STEPS.map((step) => {
          const isDone = completedSteps.has(step.id);
          const isCurrent = currentStep === step.id;
          return (
            <div key={step.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: isDone ? 'rgba(31,122,77,0.15)' : isCurrent ? 'rgba(196,154,42,0.15)' : 'rgba(255,255,255,0.04)', border: isDone ? '1px solid rgba(31,122,77,0.4)' : isCurrent ? '1px solid rgba(196,154,42,0.4)' : '1px solid rgba(255,255,255,0.08)', fontSize: 12, fontWeight: isCurrent ? 700 : 500, color: isDone ? '#22C55E' : isCurrent ? '#C49A2A' : 'var(--muted-foreground, #8891AA)' }}>
              <span>{isDone ? '✓' : step.icon}</span>
              <span>{step.title}</span>
            </div>
          );
        })}
      </div>

      <div style={{ width: '100%', maxWidth: 640, background: 'var(--card, #1A1D27)', border: '1px solid var(--border, #2E3347)', borderRadius: 20, padding: 32, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
        {error && (
          <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(220,38,38,0.1)', border: '1px solid #DC2626', color: '#DC2626', fontSize: 13, marginBottom: 20 }}>
            {error}
          </div>
        )}
        {currentStep === 1 && <Step1ChangePassword onNext={advance} setError={setError} isSubmitting={isSubmitting} setIsSubmitting={setIsSubmitting} />}
        {currentStep === 2 && <Step2TaxRegistration onNext={advance} setError={setError} isSubmitting={isSubmitting} setIsSubmitting={setIsSubmitting} />}
        {currentStep === 3 && <Step3BrandOutlet onNext={advance} setError={setError} isSubmitting={isSubmitting} setIsSubmitting={setIsSubmitting} />}
        {currentStep === 4 && <Step4MenuItems onNext={advance} setError={setError} isSubmitting={isSubmitting} setIsSubmitting={setIsSubmitting} />}
        {currentStep === 5 && <Step5FirstCashier onNext={advance} setError={setError} isSubmitting={isSubmitting} setIsSubmitting={setIsSubmitting} />}
        {currentStep === 6 && <Step6PosSetup onNext={advance} />}
        {currentStep === 7 && <Step7Complete onNext={advance} />}
      </div>
    </div>
  );
}

interface StepProps { onNext: () => void; setError: (e: string) => void; isSubmitting: boolean; setIsSubmitting: (v: boolean) => void; }

function Step1ChangePassword({ onNext, setError, isSubmitting, setIsSubmitting }: StepProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  function strength(pw: string) {
    if (pw.length < 8) return { score: 0, label: 'Too short', color: '#DC2626' };
    let s = 0;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    if (pw.length >= 12) s++;
    const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    const colors = ['#DC2626', '#F59E0B', '#F59E0B', '#22C55E', '#22C55E'];
    return { score: s, label: labels[s] ?? 'Weak', color: colors[s] ?? '#DC2626' };
  }

  const str = strength(next);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) { setError('Passwords do not match'); return; }
    if (str.score < 2) { setError('Password is too weak — use uppercase, numbers, and symbols'); return; }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ current_password: current, new_password: next }) });
      if (!res.ok) { const d = await res.json(); setError(d.message ?? 'Password change failed'); return; }
      onNext();
    } catch (err: any) { setError(err.message ?? 'Network error'); } finally { setIsSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <StepHeader icon="🔑" title="Change Your Password" subtitle="You must set a new password before continuing." />
      <Field label="Current Password"><input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required style={inputStyle} /></Field>
      <Field label="New Password">
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={10} style={inputStyle} />
        {next && (
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${(str.score / 4) * 100}%`, background: str.color, transition: 'all 200ms' }} />
            </div>
            <span style={{ fontSize: 11, color: str.color, fontWeight: 600 }}>{str.label}</span>
          </div>
        )}
      </Field>
      <Field label="Confirm New Password"><input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required style={inputStyle} /></Field>
      <SubmitBtn label="Set Password & Continue" isSubmitting={isSubmitting} />
    </form>
  );
}

function Step2TaxRegistration({ onNext, setError, isSubmitting, setIsSubmitting }: StepProps) {
  const [ntn, setNtn] = useState('');
  const [strn, setStrn] = useState('');
  const [fbrEnabled, setFbrEnabled] = useState(false);
  const [province, setProvince] = useState('punjab');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/onboarding/tax-registration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ ntn, strn, fbr_enabled: fbrEnabled, province }) });
      if (!res.ok) { const d = await res.json(); setError(d.message ?? 'Failed to save tax info'); return; }
      onNext();
    } catch (err: any) { setError(err.message ?? 'Network error'); } finally { setIsSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <StepHeader icon="🧾" title="Tax Registration" subtitle="Enter your NTN/STRN for FBR compliance. You can enable FBR integration now or later." />
      <Field label="NTN (National Tax Number)"><input type="text" value={ntn} onChange={(e) => setNtn(e.target.value)} placeholder="e.g. 1234567-8" style={inputStyle} /></Field>
      <Field label="STRN (Sales Tax Registration Number)"><input type="text" value={strn} onChange={(e) => setStrn(e.target.value)} placeholder="e.g. 12-34-5678-001-12" style={inputStyle} /></Field>
      <Field label="Province">
        <select value={province} onChange={(e) => setProvince(e.target.value)} style={inputStyle}>
          <option value="punjab">Punjab (PRA)</option>
          <option value="sindh">Sindh (SRB)</option>
          <option value="kpk">KPK (KPRA)</option>
          <option value="balochistan">Balochistan (BRA)</option>
          <option value="federal">Federal (FBR)</option>
        </select>
      </Field>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
        <input type="checkbox" checked={fbrEnabled} onChange={(e) => setFbrEnabled(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#1F7A4D' }} />
        <span style={{ fontSize: 13, color: 'var(--foreground, #F0F2F8)' }}>Enable FBR/PRA integration now<span style={{ display: 'block', fontSize: 11, color: 'var(--muted-foreground, #8891AA)', marginTop: 2 }}>You can enable this later from Outlet Settings → Compliance</span></span>
      </label>
      <SubmitBtn label="Save & Continue" isSubmitting={isSubmitting} />
    </form>
  );
}

function Step3BrandOutlet({ onNext, setError, isSubmitting, setIsSubmitting }: StepProps) {
  const [brandName, setBrandName] = useState('');
  const [outletName, setOutletName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!brandName.trim() || !outletName.trim()) { setError('Brand name and outlet name are required'); return; }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/onboarding/brand-outlet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ brand_name: brandName.trim(), outlet_name: outletName.trim(), city, address }) });
      if (!res.ok) { const d = await res.json(); setError(d.message ?? 'Failed to create brand/outlet'); return; }
      onNext();
    } catch (err: any) { setError(err.message ?? 'Network error'); } finally { setIsSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <StepHeader icon="🏪" title="Your Brand & First Outlet" subtitle="Create your restaurant brand and first outlet location." />
      <Field label="Brand / Restaurant Name *"><input type="text" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="e.g. Lahori Karahi House" required style={inputStyle} /></Field>
      <Field label="First Outlet Name *"><input type="text" value={outletName} onChange={(e) => setOutletName(e.target.value)} placeholder="e.g. Main Branch, Gulberg" required style={inputStyle} /></Field>
      <Field label="City"><input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Lahore" style={inputStyle} /></Field>
      <Field label="Address"><input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address" style={inputStyle} /></Field>
      <SubmitBtn label="Create Brand & Outlet" isSubmitting={isSubmitting} />
    </form>
  );
}

function Step4MenuItems({ onNext, setError, isSubmitting, setIsSubmitting }: StepProps) {
  const [items, setItems] = useState([{ name: '', price: '', category: '' }]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'form' | 'csv'>('form');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (mode === 'csv' && csvFile) {
        const formData = new FormData();
        formData.append('file', csvFile);
        const res = await fetch('/api/onboarding/menu-csv', { method: 'POST', credentials: 'include', body: formData });
        if (!res.ok) { const d = await res.json(); setError(d.message ?? 'CSV upload failed'); return; }
      } else {
        const validItems = items.filter((i) => i.name.trim() && i.price);
        if (validItems.length === 0) { setError('Add at least one menu item'); return; }
        const res = await fetch('/api/onboarding/menu-items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ items: validItems.map((i) => ({ name: i.name.trim(), base_price: parseFloat(i.price), category: i.category.trim() || 'General' })) }) });
        if (!res.ok) { const d = await res.json(); setError(d.message ?? 'Failed to save menu'); return; }
      }
      onNext();
    } catch (err: any) { setError(err.message ?? 'Network error'); } finally { setIsSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <StepHeader icon="🍽️" title="Add Menu Items" subtitle="Add 5–10 items to get started. You can add more from the Menu Manager later." />
      <div style={{ display: 'flex', gap: 8 }}>
        {(['form', 'csv'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, background: mode === m ? 'rgba(31,122,77,0.15)' : 'var(--card, #1A1D27)', border: mode === m ? '1px solid #1F7A4D' : '1px solid var(--border, #2E3347)', color: mode === m ? '#1F7A4D' : 'var(--muted-foreground, #8891AA)', fontSize: 13, fontWeight: mode === m ? 700 : 500, cursor: 'pointer' }}>
            {m === 'form' ? '✏️ Manual Entry' : '📄 Upload CSV'}
          </button>
        ))}
      </div>
      {mode === 'form' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map((item, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
              <input type="text" placeholder="Item name" value={item.name} onChange={(e) => setItems((prev) => prev.map((r, idx) => idx === i ? { ...r, name: e.target.value } : r))} style={{ ...inputStyle, fontSize: 13 }} />
              <input type="number" placeholder="Price (PKR)" value={item.price} onChange={(e) => setItems((prev) => prev.map((r, idx) => idx === i ? { ...r, price: e.target.value } : r))} min="0" style={{ ...inputStyle, fontSize: 13 }} />
              <input type="text" placeholder="Category" value={item.category} onChange={(e) => setItems((prev) => prev.map((r, idx) => idx === i ? { ...r, category: e.target.value } : r))} style={{ ...inputStyle, fontSize: 13 }} />
            </div>
          ))}
          <button type="button" onClick={() => setItems((prev) => [...prev, { name: '', price: '', category: '' }])} style={{ padding: '8px 0', borderRadius: 8, background: 'none', border: '1px dashed var(--border, #2E3347)', color: 'var(--muted-foreground, #8891AA)', fontSize: 13, cursor: 'pointer' }}>+ Add Row</button>
        </div>
      )}
      {mode === 'csv' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <a href="/templates/menu-import.csv" download style={{ fontSize: 12, color: '#0EA5E9' }}>⬇ Download CSV template</a>
          <input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} style={{ fontSize: 13, color: 'var(--foreground, #F0F2F8)' }} />
        </div>
      )}
      <SubmitBtn label="Save Menu & Continue" isSubmitting={isSubmitting} />
    </form>
  );
}

function Step5FirstCashier({ onNext, setError, isSubmitting, setIsSubmitting }: StepProps) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pin !== pinConfirm) { setError('PINs do not match'); return; }
    if (pin.length !== 4 || !/^\d+$/.test(pin)) { setError('PIN must be exactly 4 digits'); return; }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/onboarding/first-cashier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ full_name: name.trim(), username: username.trim(), pin }) });
      if (!res.ok) { const d = await res.json(); setError(d.message ?? 'Failed to create cashier'); return; }
      onNext();
    } catch (err: any) { setError(err.message ?? 'Network error'); } finally { setIsSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <StepHeader icon="👤" title="Add Your First Cashier" subtitle="Create a cashier account. They will log in to the POS desktop app with their PIN." />
      <Field label="Full Name *"><input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ali Hassan" required style={inputStyle} /></Field>
      <Field label="Username *"><input type="text" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, '_'))} placeholder="e.g. ali_cashier" required style={inputStyle} /></Field>
      <Field label="PIN (4 digits) *"><input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="e.g. 1234" required style={{ ...inputStyle, letterSpacing: pin ? '0.4em' : 'normal' }} /></Field>
      <Field label="Confirm PIN *"><input type="password" inputMode="numeric" maxLength={4} value={pinConfirm} onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Repeat PIN" required style={{ ...inputStyle, letterSpacing: pinConfirm ? '0.4em' : 'normal' }} /></Field>
      <SubmitBtn label="Create Cashier & Continue" isSubmitting={isSubmitting} />
    </form>
  );
}

function Step6PosSetup({ onNext }: { onNext: () => void }) {
  const [licenseKey, setLicenseKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/api/onboarding/license-key', { credentials: 'include' })
      .then((r) => r.json()).then((d) => setLicenseKey(d.license_key ?? null))
      .catch(() => {}).finally(() => setIsLoading(false));
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <StepHeader icon="🖥️" title="Install the POS App" subtitle="Download and install the Dine-OS POS desktop app on your cashier's computer." />
      <a href="/downloads/dine-os-pos-setup.exe" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderRadius: 10, background: 'rgba(31,122,77,0.1)', border: '1px solid rgba(31,122,77,0.3)', color: '#22C55E', textDecoration: 'none', fontWeight: 700, fontSize: 14 }}>
        <span style={{ fontSize: 24 }}>⬇</span>
        <div><div>Download Dine-OS POS (Windows)</div><div style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted-foreground, #8891AA)', marginTop: 2 }}>dine-os-pos-setup.exe · ~120 MB</div></div>
      </a>
      <div style={{ padding: '16px 18px', borderRadius: 10, background: 'var(--card, #1A1D27)', border: '1px solid var(--border, #2E3347)' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground, #8891AA)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Your License Key</div>
        {isLoading ? <div style={{ color: 'var(--muted-foreground, #8891AA)', fontSize: 13 }}>Loading…</div> : licenseKey ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <code style={{ flex: 1, fontSize: 14, fontWeight: 700, color: '#C49A2A', letterSpacing: '0.1em', wordBreak: 'break-all' }}>{licenseKey}</code>
            <button onClick={() => navigator.clipboard.writeText(licenseKey)} style={{ padding: '6px 12px', borderRadius: 6, background: 'var(--card, #1A1D27)', border: '1px solid var(--border, #2E3347)', color: 'var(--muted-foreground, #8891AA)', fontSize: 12, cursor: 'pointer' }}>Copy</button>
          </div>
        ) : <div style={{ color: '#DC2626', fontSize: 13 }}>Could not load license key. Contact support.</div>}
        <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted-foreground, #8891AA)' }}>Enter this key when the POS app asks for activation. One key = one device.</p>
      </div>
      <button onClick={onNext} style={{ minHeight: 52, borderRadius: 10, background: '#1F7A4D', color: '#fff', border: 'none', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>I've installed the POS app →</button>
    </div>
  );
}

function Step7Complete({ onNext }: { onNext: () => void }) {
  useEffect(() => { fetch('/api/onboarding/complete', { method: 'POST', credentials: 'include' }).catch(() => {}); }, []);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, textAlign: 'center', padding: '16px 0' }}>
      <div style={{ fontSize: 64 }}>🚀</div>
      <div>
        <h2 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: 'var(--foreground, #F0F2F8)' }}>You're all set!</h2>
        <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--muted-foreground, #8891AA)', lineHeight: 1.6 }}>Your Dine-OS account is ready. Open the POS app on your cashier's computer, enter the license key, and start taking orders.</p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
        <button onClick={onNext} style={{ minHeight: 52, borderRadius: 10, background: '#1F7A4D', color: '#fff', border: 'none', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Go to Dashboard →</button>
        <a href="/docs/getting-started" style={{ fontSize: 13, color: '#0EA5E9', textDecoration: 'none' }}>📖 Read the getting started guide</a>
      </div>
    </div>
  );
}

function StepHeader({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) {
  return (
    <div style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <span style={{ fontSize: 24 }}>{icon}</span>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--foreground, #F0F2F8)' }}>{title}</h2>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground, #8891AA)', lineHeight: 1.5 }}>{subtitle}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted-foreground, #8891AA)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</label>
      {children}
    </div>
  );
}

function SubmitBtn({ label, isSubmitting }: { label: string; isSubmitting: boolean }) {
  return (
    <button type="submit" disabled={isSubmitting} style={{ minHeight: 52, borderRadius: 10, background: '#1F7A4D', color: '#fff', border: 'none', fontSize: 15, fontWeight: 700, cursor: isSubmitting ? 'not-allowed' : 'pointer', opacity: isSubmitting ? 0.6 : 1, marginTop: 4 }}>
      {isSubmitting ? '⏳ Saving…' : label}
    </button>
  );
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', background: 'var(--input, #22263A)', border: '1px solid var(--border, #2E3347)', borderRadius: 8, color: 'var(--foreground, #F0F2F8)', fontSize: 14, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };
