'use client';

/**
 * Version History Component
 * Part of D-003 Brand-Level Menu Manager
 * 
 * Displays all published menu versions with rollback capability
 */

import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { History, Eye, RotateCcw, AlertTriangle, Send } from 'lucide-react';
import { format } from 'date-fns';

interface MenuVersion {
  id: string;
  version_number: number;
  label: string;
  status: string;
  published_at: string;
  published_by: string;
  published_by_name: string;
  is_active: boolean;
  outlet_count: number;
}

interface VersionHistoryProps {
  brandId: string;
  onPush?: (version: MenuVersion) => void;
}

export function VersionHistory({ brandId, onPush }: VersionHistoryProps) {
  const [versions, setVersions] = useState<MenuVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVersion, setSelectedVersion] = useState<MenuVersion | null>(null);
  const [rollbackDialogOpen, setRollbackDialogOpen] = useState(false);
  const [rollbackWarning, setRollbackWarning] = useState<{
    activeOrderCount: number;
    message: string;
  } | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    loadVersions();
  }, [brandId]);

  const loadVersions = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ data: MenuVersion[] }>(
        `/brands/${brandId}/menu/versions/history`
      );
      setVersions(response.data);
    } catch (err) {
      console.error('Failed to load version history:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRollbackClick = (version: MenuVersion) => {
    setSelectedVersion(version);
    setRollbackWarning(null);
    setRollbackDialogOpen(true);
  };

  const handleRollback = async () => {
    if (!selectedVersion) return;

    try {
      setRolling(true);
      const response = await apiClient.post<any>(
        `/brands/${brandId}/menu/versions/${selectedVersion.id}/rollback`,
        {}
      );

      if (response.warning && response.requiresConfirmation) {
        // Show warning about active orders
        setRollbackWarning({
          activeOrderCount: response.activeOrderCount,
          message: response.message,
        });
        return;
      }

      // Success - reload versions
      await loadVersions();
      setRollbackDialogOpen(false);
      setSelectedVersion(null);
      alert(`Successfully rolled back to Version ${selectedVersion.version_number}`);
    } catch (err: any) {
      console.error('Failed to rollback:', err);
      alert(err.message || 'Failed to rollback version');
    } finally {
      setRolling(false);
    }
  };

  const confirmRollback = async () => {
    // User confirmed despite active orders warning
    await handleRollback();
  };

  if (loading) {
    return <div className="p-8">Loading version history...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <History className="h-6 w-6" />
          Version History
        </h2>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Version</TableHead>
                <TableHead>Label</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>Published By</TableHead>
                <TableHead>Outlets</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {versions.map((version) => (
                <TableRow key={version.id}>
                  <TableCell className="font-medium">v{version.version_number}</TableCell>
                  <TableCell>{version.label || 'Untitled'}</TableCell>
                  <TableCell>
                    {format(new Date(version.published_at), 'MMM d, yyyy HH:mm')}
                  </TableCell>
                  <TableCell>{version.published_by_name || 'Unknown'}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{version.outlet_count} outlets</Badge>
                  </TableCell>
                  <TableCell>
                    {version.is_active ? (
                      <Badge className="bg-green-600">Active</Badge>
                    ) : (
                      <Badge variant="outline">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          alert(`Version ${version.version_number} snapshot view coming soon.`);
                        }}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        View
                      </Button>
                      {onPush && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onPush(version)}
                        >
                          <Send className="h-3 w-3 mr-1" />
                          Push
                        </Button>
                      )}
                      {!version.is_active && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRollbackClick(version)}
                        >
                          <RotateCcw className="h-3 w-3 mr-1" />
                          Rollback
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rollback Confirmation Dialog */}
      <Dialog open={rollbackDialogOpen} onOpenChange={setRollbackDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rollback to Version {selectedVersion?.version_number}</DialogTitle>
            <DialogDescription>
              {rollbackWarning
                ? 'Warning: Active orders detected'
                : 'This will create a new version with the same content'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {rollbackWarning ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded p-4 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-yellow-900 mb-1">Active Orders Warning</p>
                  <p className="text-sm text-yellow-800">{rollbackWarning.message}</p>
                  <p className="text-sm text-yellow-800 mt-2">
                    Rolling back now may cause confusion for active orders. Are you sure you want to
                    proceed?
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  Rolling back to <strong>Version {selectedVersion?.version_number}</strong> (
                  {selectedVersion?.label || 'Untitled'}) will:
                </p>
                <ul className="list-disc list-inside text-sm text-gray-600 space-y-1 ml-2">
                  <li>Create a new version with the same menu content</li>
                  <li>Mark the new version as active</li>
                  <li>NOT automatically push to outlets (you must push manually)</li>
                </ul>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRollbackDialogOpen(false);
                setRollbackWarning(null);
              }}
              disabled={rolling}
            >
              Cancel
            </Button>
            <Button
              onClick={rollbackWarning ? confirmRollback : handleRollback}
              disabled={rolling}
              variant={rollbackWarning ? 'destructive' : 'default'}
            >
              {rolling ? 'Rolling back...' : rollbackWarning ? 'Proceed Anyway' : 'Confirm Rollback'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
