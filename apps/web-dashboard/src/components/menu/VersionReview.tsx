'use client';

/**
 * Version Review Component
 * Part of D-003 Brand-Level Menu Manager
 *
 * Outlet managers use this to review a new version's diff,
 * detect orphaned overrides, and apply the version.
 */

import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Bell,
  Eye,
  RefreshCw,
  Info,
} from 'lucide-react';
import { format } from 'date-fns';

interface DiffItem {
  type: 'added' | 'removed' | 'modified';
  entity: 'category' | 'item' | 'variant' | 'modifier';
  id: string;
  name: string;
  details?: string;
}

interface OrphanedOverride {
  overrideId: string;
  itemId: string;
  itemName: string;
  variantId?: string;
  variantName?: string;
  reason: string;
}

interface AvailableVersion {
  id: string;
  version_number: number;
  label: string;
  published_at: string;
  published_by_name: string;
  is_applied: boolean;
  diff?: DiffItem[];
  orphaned_overrides?: OrphanedOverride[];
  active_order_count?: number;
}

interface VersionReviewProps {
  outletId: string;
  onApplied?: () => void;
}

export function VersionReview({ outletId, onApplied }: VersionReviewProps) {
  const [versions, setVersions] = useState<AvailableVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVersion, setSelectedVersion] = useState<AvailableVersion | null>(null);
  const [applyDialogOpen, setApplyDialogOpen] = useState(false);
  const [applyResult, setApplyResult] = useState<{
    appliedVersion: number;
    orphanedOverrides: OrphanedOverride[];
    warning?: string;
  } | null>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'diff' | 'orphans'>('diff');

  useEffect(() => {
    loadVersions();
  }, [outletId]);

  const loadVersions = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ data: AvailableVersion[] }>(
        `/outlets/${outletId}/menu/available-versions`
      );
      setVersions(response.data);
    } catch (err) {
      console.error('Failed to load available versions:', err);
    } finally {
      setLoading(false);
    }
  };

  const openReview = (version: AvailableVersion) => {
    setSelectedVersion(version);
    setApplyResult(null);
    setError(null);
    setActiveTab('diff');
    setApplyDialogOpen(true);
  };

  const handleApply = async () => {
    if (!selectedVersion) return;

    try {
      setApplying(true);
      setError(null);

      const response = await apiClient.post<{
        appliedVersion: number;
        orphanedOverrides: OrphanedOverride[];
        warning?: string;
      }>(`/outlets/${outletId}/menu/apply-version`, {
        versionId: selectedVersion.id,
      });

      setApplyResult(response);

      // Reload version list to update badges
      await loadVersions();

      if (onApplied) onApplied();
    } catch (err: any) {
      console.error('Failed to apply version:', err);
      setError(err.message || 'Failed to apply version');
    } finally {
      setApplying(false);
    }
  };

  const diffTypeIcon = (type: DiffItem['type']) => {
    if (type === 'added') return <Plus className="h-3.5 w-3.5 text-green-400" />;
    if (type === 'removed') return <Minus className="h-3.5 w-3.5 text-red-400" />;
    return <RefreshCw className="h-3.5 w-3.5 text-yellow-400" />;
  };

  const diffTypeBg = (type: DiffItem['type']) => {
    if (type === 'added') return 'bg-green-500/10 border-green-500/30 text-green-300';
    if (type === 'removed') return 'bg-red-500/10 border-red-500/30 text-red-300';
    return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300';
  };

  const newVersions = versions.filter((v) => !v.is_applied);
  const appliedVersions = versions.filter((v) => v.is_applied);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-brand-400" />
          <p className="text-sm text-slate-400">Loading available versions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* New versions badge */}
      {newVersions.length > 0 && (
        <div className="flex items-center gap-3 rounded-brand border border-brand-500/40 bg-brand-500/10 p-4">
          <Bell className="h-5 w-5 text-brand-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-brand-300">
              {newVersions.length} new menu version{newVersions.length > 1 ? 's' : ''} available
            </p>
            <p className="text-xs text-brand-400/70">
              Review and apply the latest brand menu to keep your outlet up-to-date.
            </p>
          </div>
        </div>
      )}

      {/* Available (unapplied) versions */}
      {newVersions.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
            New Versions Available
          </h3>
          {newVersions.map((version) => (
            <Card key={version.id} className="border-brand-500/30 bg-brand-500/5">
              <CardContent className="flex items-center justify-between p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-brand-500 text-black font-bold">
                      v{version.version_number}
                    </Badge>
                    <span className="font-medium text-slate-200">
                      {version.label || 'Untitled Version'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Published {format(new Date(version.published_at), 'MMM d, yyyy')} by{' '}
                    {version.published_by_name}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => openReview(version)}
                  className="gap-2"
                >
                  <Eye className="h-4 w-4" />
                  Review & Apply
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Applied versions history */}
      {appliedVersions.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
            Applied Versions
          </h3>
          {appliedVersions.map((version) => (
            <Card key={version.id} className="border-slate-700/40 bg-slate-800/30">
              <CardContent className="flex items-center justify-between p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="bg-green-500/20 text-green-300">
                      v{version.version_number}
                    </Badge>
                    <span className="font-medium text-slate-300">
                      {version.label || 'Untitled Version'}
                    </span>
                    <Badge variant="outline" className="text-green-400 border-green-500/40 text-xs">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Applied
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Published {format(new Date(version.published_at), 'MMM d, yyyy')} by{' '}
                    {version.published_by_name}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openReview(version)}
                  className="gap-2 text-slate-400"
                >
                  <Eye className="h-4 w-4" />
                  View Details
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {versions.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-slate-800/50 p-5 mb-4">
            <Info className="h-8 w-8 text-slate-500" />
          </div>
          <p className="text-slate-300 font-medium">No versions available yet</p>
          <p className="text-slate-500 text-sm mt-1">
            Brand HQ hasn't pushed any menu versions to this outlet.
          </p>
        </div>
      )}

      {/* Review / Apply Dialog */}
      <Dialog open={applyDialogOpen} onOpenChange={setApplyDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Menu Version v{selectedVersion?.version_number}
              {selectedVersion?.label && (
                <span className="text-slate-400 font-normal">— {selectedVersion.label}</span>
              )}
            </DialogTitle>
            <DialogDescription>
              {applyResult
                ? 'Version applied successfully.'
                : `Published ${selectedVersion?.published_at ? format(new Date(selectedVersion.published_at), 'MMM d, yyyy HH:mm') : ''} by ${selectedVersion?.published_by_name}`}
            </DialogDescription>
          </DialogHeader>

          {/* Success state */}
          {applyResult ? (
            <div className="py-6 space-y-4">
              <div className="flex flex-col items-center text-center gap-3">
                <CheckCircle2 className="h-14 w-14 text-green-400" />
                <p className="text-lg font-semibold text-slate-100">
                  Version {applyResult.appliedVersion} Applied!
                </p>
                {applyResult.warning && (
                  <p className="text-sm text-yellow-400">{applyResult.warning}</p>
                )}
              </div>
              {applyResult.orphanedOverrides.length > 0 && (
                <div className="rounded-brand border border-yellow-500/30 bg-yellow-500/10 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-400" />
                    <p className="text-sm font-medium text-yellow-300">
                      {applyResult.orphanedOverrides.length} overrides removed
                    </p>
                  </div>
                  <p className="text-xs text-yellow-400/70">
                    The following overrides referred to items no longer in the menu and were
                    automatically cleaned up.
                  </p>
                  <ul className="mt-2 space-y-1">
                    {applyResult.orphanedOverrides.map((o) => (
                      <li key={o.overrideId} className="text-xs text-yellow-300">
                        • {o.itemName}
                        {o.variantName && ` (${o.variantName})`} — {o.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Tab bar */}
              <div className="flex gap-1 border-b border-slate-700/60 pb-0">
                <button
                  onClick={() => setActiveTab('diff')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'diff'
                      ? 'border-brand-500 text-brand-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Changes
                  {selectedVersion?.diff && (
                    <span className="ml-1.5 text-xs bg-slate-700 rounded px-1">
                      {selectedVersion.diff.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('orphans')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'orphans'
                      ? 'border-brand-500 text-brand-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Affected Overrides
                  {selectedVersion?.orphaned_overrides &&
                    selectedVersion.orphaned_overrides.length > 0 && (
                      <span className="ml-1.5 text-xs bg-yellow-500/30 text-yellow-300 rounded px-1">
                        {selectedVersion.orphaned_overrides.length}
                      </span>
                    )}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-2 space-y-2 pr-1">
                {activeTab === 'diff' && (
                  <>
                    {selectedVersion?.diff && selectedVersion.diff.length > 0 ? (
                      selectedVersion.diff.map((change, i) => (
                        <div
                          key={i}
                          className={`flex items-start gap-2 rounded-brand border p-3 text-sm ${diffTypeBg(
                            change.type
                          )}`}
                        >
                          {diffTypeIcon(change.type)}
                          <div className="flex-1">
                            <span className="font-medium">{change.name}</span>
                            <span className="ml-2 text-xs opacity-60 capitalize">
                              ({change.entity})
                            </span>
                            {change.details && (
                              <p className="text-xs opacity-70 mt-0.5">{change.details}</p>
                            )}
                          </div>
                          <Badge variant="outline" className="text-xs capitalize shrink-0">
                            {change.type}
                          </Badge>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-slate-400 text-sm">
                        <p>No diff information available.</p>
                        <p className="text-xs mt-1 text-slate-500">
                          Apply the version to see applied changes.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {activeTab === 'orphans' && (
                  <>
                    {selectedVersion?.orphaned_overrides &&
                    selectedVersion.orphaned_overrides.length > 0 ? (
                      <>
                        <div className="flex items-start gap-2 rounded-brand border border-yellow-500/30 bg-yellow-500/10 p-3 mb-2">
                          <AlertTriangle className="h-4 w-4 text-yellow-400 mt-0.5 shrink-0" />
                          <p className="text-xs text-yellow-300">
                            The following outlet overrides refer to items/variants that were removed
                            in this version. They will be automatically deleted when you apply.
                          </p>
                        </div>
                        {selectedVersion.orphaned_overrides.map((o) => (
                          <div
                            key={o.overrideId}
                            className="rounded-brand border border-yellow-500/20 bg-yellow-500/5 p-3"
                          >
                            <p className="text-sm font-medium text-yellow-300">
                              {o.itemName}
                              {o.variantName && (
                                <span className="text-yellow-400/70"> / {o.variantName}</span>
                              )}
                            </p>
                            <p className="text-xs text-yellow-400/60 mt-0.5">{o.reason}</p>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div className="text-center py-8 text-slate-400 text-sm">
                        <CheckCircle2 className="h-8 w-8 text-green-400 mx-auto mb-2" />
                        <p>No orphaned overrides detected.</p>
                        <p className="text-xs mt-1 text-slate-500">
                          All your current overrides are still valid in this version.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Active orders warning */}
              {selectedVersion?.active_order_count != null &&
                selectedVersion.active_order_count > 0 && (
                  <div className="flex items-start gap-2 rounded-brand border border-orange-500/30 bg-orange-500/10 p-3">
                    <AlertTriangle className="h-4 w-4 text-orange-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-orange-300">
                      <strong>{selectedVersion.active_order_count} active orders</strong> are using
                      the current menu version. Applying now is safe — open orders will retain their
                      original prices.
                    </p>
                  </div>
                )}

              {error && (
                <div className="rounded-brand border border-red-500/30 bg-red-500/10 p-3">
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              )}
            </>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setApplyDialogOpen(false);
                setApplyResult(null);
              }}
            >
              {applyResult ? 'Close' : 'Cancel'}
            </Button>
            {!applyResult && !selectedVersion?.is_applied && (
              <Button onClick={handleApply} disabled={applying} className="gap-2">
                {applying ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    Applying...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Apply Version
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
