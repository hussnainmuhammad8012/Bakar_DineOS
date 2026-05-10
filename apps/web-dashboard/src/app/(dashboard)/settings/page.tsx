'use client';

import { useState } from 'react';
import { clsx } from 'clsx';
import {
  Building2, Flag, Percent, CreditCard, Receipt, Truck, Shield,
  Palette, Bell, BarChart3, Star, MessageSquare, PackageSearch,
  History, Database, ChevronRight, MapPin, MonitorSmartphone, ExternalLink
} from 'lucide-react';
import BrandsTab from '@/components/settings/BrandsTab';
import OutletsTab from '@/components/settings/OutletsTab';
import TaxTab from '@/components/settings/TaxTab';
import RegistersTab from '@/components/settings/RegistersTab';
import InventoryTab from '@/components/settings/InventoryTab';
import ReportsTab from '@/components/settings/ReportsTab';
import GeneralTab from '@/components/settings/GeneralTab';
import ThemeTab from '@/components/settings/ThemeTab';
import ComplianceTab from '@/components/settings/ComplianceTab';

const TABS = [
  { key: 'general',     label: 'General',     icon: Building2 },
  { key: 'brands',      label: 'Brands',      icon: Flag },
  { key: 'outlets',     label: 'Outlets',     icon: MapPin },
  { key: 'registers',   label: 'Registers',   icon: MonitorSmartphone },
  { key: 'tax',         label: 'Tax',          icon: Percent },
  { key: 'payments',    label: 'Payments',     icon: CreditCard },
  { key: 'receipts',    label: 'Receipts',     icon: Receipt },
  { key: 'delivery',    label: 'Delivery',     icon: Truck },
  { key: 'compliance',  label: 'FBR/PRA',      icon: Shield },
  { key: 'theme',       label: 'Theme',        icon: Palette },
  { key: 'notifications',label:'Notifications', icon: Bell },
  { key: 'reports',     label: 'Reports',      icon: BarChart3 },
  { key: 'loyalty',     label: 'Loyalty',      icon: Star },
  { key: 'inventory',   label: 'Inventory',    icon: PackageSearch },
  { key: 'audit',       label: 'Audit Logs',   icon: History },
  { key: 'backup',      label: 'Backup & Data',icon: Database },
];

function PlaceholderTab({ label, icon: Icon }: { label: string; icon: any }) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="rounded-brand border border-brand-500/30 bg-brand-500/5 p-4 flex gap-4">
        {Icon && <Icon className="h-6 w-6 text-brand-400 shrink-0" />}
        <div>
          <h4 className="text-sm font-semibold text-brand-100">{label} Configuration</h4>
          <p className="mt-1 text-xs text-brand-300/80 leading-relaxed max-w-2xl">
            Configure your {label.toLowerCase()} settings and integrations here. Note that some advanced {label.toLowerCase()} features may require connecting third-party services or API keys according to your business architecture.
          </p>
        </div>
      </div>

      <div className="card border-dashed border-slate-700 bg-transparent flex flex-col items-center justify-center py-16">
        <div className="p-4 rounded-full bg-slate-800/50 mb-4">
          {Icon && <Icon className="h-8 w-8 text-slate-400" />}
        </div>
        <p className="text-sm text-slate-400 font-medium text-center max-w-sm">
          The {label} module is currently being provisioned for your tenant.
        </p>
        <button className="mt-6 btn btn-secondary btn-sm gap-2 text-brand-400 hover:text-brand-300">
          View {label} Integration Guide <ExternalLink className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const [tab, setTab] = useState('general');
  const current = TABS.find(t => t.key === tab);

  return (
    <div className="flex h-full gap-6">
      {/* Settings sidebar */}
      <aside className="w-56 shrink-0 space-y-0.5">
        <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Settings</p>
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={clsx('nav-item w-full', key === tab && 'nav-item-active')}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">{label}</span>
            {key === tab && <ChevronRight className="h-3 w-3" />}
          </button>
        ))}
      </aside>

      {/* Settings content */}
      <div className="flex-1 overflow-y-auto">
        <h2 className="mb-4 text-xl font-bold text-slate-100">{current?.label}</h2>
        {tab === 'general' ? (
          <GeneralTab />
        ) : tab === 'brands' ? (
          <BrandsTab />
        ) : tab === 'outlets' ? (
          <OutletsTab />
        ) : tab === 'registers' ? (
          <RegistersTab />
        ) : tab === 'tax' ? (
          <TaxTab />
        ) : tab === 'compliance' ? (
          <ComplianceTab />
        ) : tab === 'inventory' ? (
          <InventoryTab />
        ) : tab === 'reports' ? (
          <ReportsTab />
        ) : tab === 'theme' ? (
          <ThemeTab />
        ) : (
          <PlaceholderTab label={current?.label ?? ''} icon={current?.icon} />
        )}
      </div>
    </div>
  );
}
