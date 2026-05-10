'use client';

import { useRealtimeSocket } from '@/lib/socket';

/**
 * Mounts the Socket.io connection for real-time query invalidation.
 * Rendered as a headless client component inside the dashboard layout.
 */
export default function RealtimeProvider({ tenantId, token }: { tenantId: string; token: string }) {
  // Mounts the Socket.io connection for real-time query invalidation.
  useRealtimeSocket(tenantId, token);
  return null;
}
