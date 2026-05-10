'use client';

/**
 * Version Publisher Component
 * Part of D-003 Brand-Level Menu Manager
 * 
 * Allows publishing draft menu as an immutable version
 */

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CheckCircle2, AlertCircle, Rocket } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface VersionPublisherProps {
  brandId: string;
  onPublished?: (versionId: string, versionNumber: number) => void;
}

export function VersionPublisher({ brandId, onPublished }: VersionPublisherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ versionId: string; versionNumber: number } | null>(null);

  const handlePublish = async () => {
    try {
      setPublishing(true);
      setError(null);

      const response = await apiClient.post<{
        versionId: string;
        versionNumber: number;
        snapshotHash: string;
      }>(`/brands/${brandId}/menu/versions`, {
        label: label || undefined,
      });

      setSuccess({
        versionId: response.versionId,
        versionNumber: response.versionNumber,
      });

      if (onPublished) {
        onPublished(response.versionId, response.versionNumber);
      }

      // Reset form after 2 seconds and close
      setTimeout(() => {
        setOpen(false);
        setLabel('');
        setSuccess(null);
        router.push(`/brands/${brandId}/menu/versions`);
      }, 2000);
    } catch (err: any) {
      console.error('Failed to publish version:', err);
      
      if (err.body?.errors) {
        // Validation errors from menu parser
        const errorMessages = err.body.errors.map((e: any) => e.message).join(', ');
        setError(`Menu validation failed: ${errorMessages}`);
      } else {
        setError(err.message || 'Failed to publish version');
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="bg-green-600 hover:bg-green-700">
          <Rocket className="mr-2 h-5 w-5" />
          Publish Version
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish Menu Version</DialogTitle>
          <DialogDescription>
            Create an immutable version of your draft menu. This version can be pushed to outlets.
          </DialogDescription>
        </DialogHeader>

        {!success ? (
          <>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="label">Version Label (Optional)</Label>
                <Input
                  id="label"
                  placeholder="e.g., Summer Menu 2024, Ramadan Special"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  disabled={publishing}
                />
                <p className="text-sm text-gray-500 mt-1">
                  If not provided, will be auto-generated as "Version X"
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded p-3 flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-red-800">{error}</div>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Once published, this version cannot be edited. You can create
                  a new draft to make changes.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={publishing}>
                Cancel
              </Button>
              <Button onClick={handlePublish} disabled={publishing}>
                {publishing ? 'Publishing...' : 'Publish'}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className="py-8 text-center">
            <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Version Published Successfully!</h3>
            <p className="text-gray-600">
              Version {success.versionNumber} has been created.
            </p>
            <p className="text-sm text-gray-500 mt-2">Redirecting to version history...</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
