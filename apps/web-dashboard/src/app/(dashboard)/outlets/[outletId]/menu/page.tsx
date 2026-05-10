'use client';

/**
 * Outlet Menu Management Page
 * Route: /outlets/[outletId]/menu
 *
 * Outlet managers can review and apply brand versions,
 * and configure local price overrides per platform.
 */

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { VersionReview } from '@/components/menu/VersionReview';
import { OutletOverrideInterface } from '@/components/menu/OutletOverrideInterface';
import { Store, Tag, Bell } from 'lucide-react';
import { clsx } from 'clsx';

type Tab = 'versions' | 'overrides';

const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'versions',  label: 'Version Updates', icon: Bell },
  { id: 'overrides', label: 'Price Overrides',  icon: Tag },
];

export default function OutletMenuPage() {
  const params = useParams<{ outletId: string }>();
  const outletId = params.outletId;
  const [activeTab, setActiveTab] = useState<Tab>('versions');

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-brand bg-brand-500/15">
          <Store className="h-5 w-5 text-brand-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-100">Outlet Menu Manager</h1>
          <p className="text-xs text-slate-500">
            Apply brand versions and configure local pricing overrides
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-700/60">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={clsx(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              activeTab === id
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'versions' && (
          <VersionReview
            outletId={outletId}
            onApplied={() => setActiveTab('overrides')}
          />
        )}
        {activeTab === 'overrides' && <OutletOverrideInterface outletId={outletId} />}
      </div>
    </div>
  );
}
