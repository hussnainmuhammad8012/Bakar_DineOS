import { io, type Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';

// Use LAN IP from env, not localhost (which resolves to the phone itself)
const WS_URL = process.env.EXPO_PUBLIC_WS_URL || 'http://localhost:4000';

let globalSocket: Socket | null = null;

export async function getSocket(tenantId: string, userId: string): Promise<Socket> {
  if (globalSocket?.connected) return globalSocket;

  // Disconnect stale socket before creating a new one
  if (globalSocket) {
    globalSocket.disconnect();
    globalSocket = null;
  }

  const token = await SecureStore.getItemAsync('access_token');

  globalSocket = io(WS_URL, {
    // The API registers fastify-socket.io with path: '/ws/'
    path: '/ws/',
    auth: {
      token,
      tenant_id: tenantId,
      user_id: userId,
      role: 'owner',
    },
    transports: ['websocket'],
    reconnectionAttempts: 10,
    reconnectionDelay: 2000,
    timeout: 10000,
  });

  globalSocket.on('connect', () => {
    console.log('[Socket] Connected to', WS_URL);
  });

  globalSocket.on('connect_error', (err) => {
    console.warn('[Socket] Connection error:', err.message);
  });

  globalSocket.on('disconnect', (reason) => {
    console.log('[Socket] Disconnected:', reason);
  });

  return globalSocket;
}

export function disconnectSocket() {
  if (globalSocket) {
    globalSocket.disconnect();
    globalSocket = null;
  }
}
