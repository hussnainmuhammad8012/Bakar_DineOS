/**
 * KDS Desktop — useSocket hook
 * Connects to the POS API WebSocket and subscribes to outlet-scoped events.
 */
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type { KdsTicket } from './types';

const API_URL = import.meta.env['VITE_API_URL'] ?? 'http://localhost:3000';

export function useKdsSocket(outletId: string, tenantId: string, token: string) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [tickets, setTickets] = useState<KdsTicket[]>([]);

  useEffect(() => {
    if (!outletId || !tenantId || !token) return;

    const socket = io(API_URL, {
      path: '/ws/',
      auth: { token, tenant_id: tenantId, outlet_id: outletId, role: 'staff' },
      query: { clientType: 'kds' },
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));

    // New order comes in → add ticket
    socket.on('order:created', (data: KdsTicket) => {
      setTickets(prev => [data, ...prev]);
    });

    // Order updated (status changed from POS)
    socket.on('order:updated', (data: { id: string; status: string; items?: any[] }) => {
      setTickets(prev =>
        prev.map(t =>
          t.id === data.id ? { ...t, status: data.status as any, items: data.items ?? t.items } : t
        )
      );
    });

    // Order was paid/voided — remove from KDS
    socket.on('order:paid', ({ id }: { id: string }) => {
      setTickets(prev => prev.filter(t => t.id !== id));
    });
    socket.on('order:voided', ({ id }: { id: string }) => {
      setTickets(prev => prev.filter(t => t.id !== id));
    });

    return () => {
      socket.disconnect();
    };
  }, [outletId, tenantId, token]);

  const bumpTicket = (ticketId: string, nextStatus: KdsTicket['status']) => {
    setTickets(prev =>
      prev.map(t => (t.id === ticketId ? { ...t, status: nextStatus } : t))
    );
    socketRef.current?.emit('kds:bump', { ticket_id: ticketId, status: nextStatus });
  };

  const removeTicket = (ticketId: string) => {
    setTickets(prev => prev.filter(t => t.id !== ticketId));
    socketRef.current?.emit('kds:complete', { ticket_id: ticketId });
  };

  return { isConnected, tickets, setTickets, bumpTicket, removeTicket };
}
