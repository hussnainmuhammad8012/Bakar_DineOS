'use client';

/**
 * Push Interface Component
 * Part of D-003 Brand-Level Menu Manager
 * 
 * Allows pushing menu versions to selected outlets
 */

import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';

interface Outlet {
  id: string;
  name: string;
  code: string;
  currentMenuVersionId?: string;
  currentVersionNumber?: number;
  currentVersionLabel?: string;
}

interface PushInterfaceProps {
  brandId: string;
  versionId: string;
  versionNumber: number;
  versionLabel?: string;
}

export function PushInterface({
  brandId,
  versionId,
  versionNumber,
  versionLabel,
}: PushInterfaceProps) {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [selectedOutlets, setSelectedOutlets] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pushing, setPushing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadOutlets();
  }, [brandId]);

  const loadOutlets = async () => {
    try {
      setLoading(true);
      // Get all outlets for this brand
      const response = await apiClient.get<{ data: any[] }>(`/outlets?brand_id=${brandId}`);
      setOutlets(response.data);
    } catch (err) {
      console.error('Failed to load outlets:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleOutlet = (outletId: string) => {
    const newSelected = new Set(selectedOutlets);
    if (newSelected.has(outletId)) {
      newSelected.delete(outletId);
    } else {
      newSelected.add(outletId);
    }
    setSelectedOutlets(newSelected);
  };

  const selectAll = () => {
    setSelectedOutlets(new Set(outlets.map((o) => o.id)));
  };

  const deselectAll = () => {
    setSelectedOutlets(new Set());
  };

  const handlePush = async () => {
    if (selectedOutlets.size === 0) {
      alert('Please select at least one outlet');
      return;
    }

    try {
      setPushing(true);
      setError(null);

      await apiClient.post(`/brands/${brandId}/menu/versions/${versionId}/push`, {
        outletIds: Array.from(selectedOutlets),
      });

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        deselectAll();
      }, 3000);
    } catch (err: any) {
      console.error('Failed to push version:', err);
      setError(err.message || 'Failed to push version to outlets');
    } finally {
      setPushing(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading outlets...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Push Menu Version to Outlets</CardTitle>
          <p className="text-sm text-gray-600">
            Version {versionNumber}: {versionLabel || 'Untitled'}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              {selectedOutlets.size} of {outlets.length} outlets selected
            </div>
            <div className="space-x-2">
              <Button variant="outline" size="sm" onClick={selectAll}>
                Select All
              </Button>
              <Button variant="outline" size="sm" onClick={deselectAll}>
                Deselect All
              </Button>
            </div>
          </div>

          <div className="border rounded-lg divide-y max-h-96 overflow-y-auto">
            {outlets.map((outlet) => {
              const isSelected = selectedOutlets.has(outlet.id);
              const isCurrent = outlet.currentMenuVersionId === versionId;

              return (
                <div
                  key={outlet.id}
                  className={`p-4 flex items-center justify-between hover:bg-gray-50 cursor-pointer ${
                    isSelected ? 'bg-blue-50' : ''
                  }`}
                  onClick={() => toggleOutlet(outlet.id)}
                >
                  <div className="flex items-center gap-3">
                    <Checkbox checked={isSelected} onCheckedChange={() => toggleOutlet(outlet.id)} />
                    <div>
                      <div className="font-medium">{outlet.name}</div>
                      <div className="text-sm text-gray-500">Code: {outlet.code}</div>
                      {outlet.currentVersionNumber && (
                        <div className="text-xs text-gray-400 mt-1">
                          Current: Version {outlet.currentVersionNumber}
                          {outlet.currentVersionLabel && ` - ${outlet.currentVersionLabel}`}
                        </div>
                      )}
                    </div>
                  </div>
                  {isCurrent && (
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      Current
                    </Badge>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded p-3 flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-800">{error}</div>
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 rounded p-3 flex items-start gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-green-800">
                Version pushed successfully to {selectedOutlets.size} outlet(s)!
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button
              onClick={handlePush}
              disabled={pushing || selectedOutlets.size === 0}
              size="lg"
            >
              <Send className="mr-2 h-4 w-4" />
              {pushing ? 'Pushing...' : `Push to ${selectedOutlets.size} Outlet(s)`}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
