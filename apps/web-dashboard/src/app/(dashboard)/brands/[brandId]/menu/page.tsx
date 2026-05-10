'use client';

/**
 * Brand Menu Management Page
 * Route: /brands/[brandId]/menu
 *
 * Hub for Brand HQ to edit draft, publish versions, view history, and push to outlets.
 */

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { BrandMenuEditor } from '@/components/menu/BrandMenuEditor';
import { VersionPublisher } from '@/components/menu/VersionPublisher';
import { VersionHistory } from '@/components/menu/VersionHistory';
import { PushInterface } from '@/components/menu/PushInterface';
import {
  UtensilsCrossed,
  History,
  Send,
  FileEdit,
} from 'lucide-react';
import { clsx } from 'clsx';

type Tab = 'editor' | 'history' | 'push';

const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'editor',  label: 'Menu Editor',    icon: FileEdit },
  { id: 'history', label: 'Version History', icon: History },
  { id: 'push',    label: 'Push to Outlets', icon: Send },
];

export default function BrandMenuPage() {
  const params = useParams<{ brandId: string }>();
  const brandId = params.brandId;
  const [activeTab, setActiveTab] = useState<Tab>('editor');
  const [lastPublishedVersion, setLastPublishedVersion] = useState<{
    id: string;
    number: number;
    label?: string;
  } | null>(null);

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-brand bg-brand-500/15">
            <UtensilsCrossed className="h-5 w-5 text-brand-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Brand Menu Manager</h1>
            <p className="text-xs text-slate-500">
              Edit draft → Publish version → Push to outlets
            </p>
          </div>
        </div>
        {/* Publish button always visible */}
        <VersionPublisher
          brandId={brandId}
          onPublished={(versionId, versionNumber) => {
            setLastPublishedVersion({ id: versionId, number: versionNumber });
            setActiveTab('push');
          }}
        />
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
        {activeTab === 'editor' && <BrandMenuEditor brandId={brandId} />}

        {activeTab === 'history' && (
          <VersionHistory
            brandId={brandId}
            onPush={(v) => {
              setLastPublishedVersion({ id: v.id, number: v.version_number, label: v.label });
              setActiveTab('push');
            }}
          />
        )}

        {activeTab === 'push' && (
          <div className="space-y-4">
            {lastPublishedVersion ? (
              <PushInterface
                brandId={brandId}
                versionId={lastPublishedVersion.id}
                versionNumber={lastPublishedVersion.number}
                {...(lastPublishedVersion.label ? { versionLabel: lastPublishedVersion.label } : {})}
              />
            ) : (
              <VersionHistoryPushSelector brandId={brandId} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * When no version was just published, let the user pick a version from history to push.
 */
function VersionHistoryPushSelector({ brandId }: { brandId: string }) {
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [selectedVersionNumber, setSelectedVersionNumber] = useState<number>(0);
  const [selectedVersionLabel, setSelectedVersionLabel] = useState<string | undefined>();

  if (selectedVersionId) {
    return (
      <PushInterface
        brandId={brandId}
        versionId={selectedVersionId}
        versionNumber={selectedVersionNumber}
        {...(selectedVersionLabel ? { versionLabel: selectedVersionLabel } : {})}
      />
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
      <div className="rounded-full bg-slate-800/50 p-5">
        <Send className="h-8 w-8 text-slate-500" />
      </div>
      <p className="text-slate-300 font-medium">Select a version to push</p>
      <p className="text-slate-500 text-sm max-w-xs">
        Go to Version History and click "Push" on any published version, or publish a new version
        first.
      </p>
    </div>
  );
}
