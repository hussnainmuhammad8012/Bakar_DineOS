'use client';

import { io, type Socket } from 'socket.io-client';
import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'wss://api.posplatform.pk';

let globalSocket: Socket | null = null;

export function getSocket(tenantId: string, token: string): Socket {
  if (!globalSocket || !globalSocket.connected) {
    globalSocket = io(`${WS_URL}/ws/dashboard/${tenantId}`, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });
  }
  return globalSocket;
}

/**
 * useRealtimeSocket — establishes WS connection and wires query invalidations
 * from server events per Part 8.1 spec.
 */
export function useRealtimeSocket(tenantId: string, token: string) {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);

  const invalidate = useCallback((keys: unknown[]) => {
    queryClient.invalidateQueries({ queryKey: keys });
  }, [queryClient]);

  useEffect(() => {
    if (!tenantId || !token) return;

    const socket = getSocket(tenantId, token);
    socketRef.current = socket;

    // Event → query invalidation map (Part 8.1 real-time spec)
    socket.on('order:created',     () => invalidate(['orders', 'live']));
    socket.on('order:updated',     () => invalidate(['orders', 'live']));
    socket.on('order:paid',        () => invalidate(['orders', 'live', 'reports', 'today']));
    socket.on('menu:invalidated',  () => invalidate(['menu']));
    socket.on('inventory:low_stock', () => invalidate(['inventory', 'alerts']));
    socket.on('void:requested',    () => invalidate(['voids', 'approval_queue']));
    socket.on('branch:online',     (data) => invalidate(['branches', data.outlet_id]));
    socket.on('branch:offline',    (data) => invalidate(['branches', data.outlet_id]));

    return () => {
      socket.off('order:created');
      socket.off('order:updated');
      socket.off('order:paid');
      socket.off('menu:invalidated');
      socket.off('inventory:low_stock');
      socket.off('void:requested');
      socket.off('branch:online');
      socket.off('branch:offline');
    };
  }, [tenantId, token, invalidate]);

  return socketRef;
}
