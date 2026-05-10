import { Server as SocketServer } from 'socket.io';
import { io as SocketClient } from 'socket.io-client';
import { createServer } from 'http';
import { onlineDetector } from './online-detector.ts';

export function setupSocketServer(apiBaseUrl: string, jwtToken: string, deviceId: string) {
  // Local server for KDS and CFD on the LAN
  const httpServer = createServer();
  const localIo = new SocketServer(httpServer, {
    cors: { origin: '*' } // Internal network
  });

  localIo.on('connection', (socket) => {
    console.log('[Socket] Local client connected:', socket.id);
    
    socket.on('disconnect', () => {
      console.log('[Socket] Local client disconnected:', socket.id);
    });

    // Forward KDS bumps to main process (IPC can handle the actual DB update)
    socket.on('kds:bump', (data) => {
      // Broadcast to other local clients
      localIo.emit('kds:bumped', data);
    });
  });

  httpServer.listen(9101, '0.0.0.0', () => {
    console.log('[Socket] Local server bound to port 9101');
  });

  // Cloud bridge
  const cloudIo = SocketClient(apiBaseUrl.replace('http', 'ws'), {
    auth: { token: jwtToken },
    query: { deviceId },
    autoConnect: false,
  });

  // Wire online status to cloud connection
  onlineDetector.on('online', () => {
    if (!cloudIo.connected) cloudIo.connect();
  });

  onlineDetector.on('offline', () => {
    if (cloudIo.connected) cloudIo.disconnect();
  });

  // Forward cloud events to local clients
  cloudIo.on('order:updated', (data) => localIo.emit('order:updated', data));
  cloudIo.on('menu:invalidated', (data) => localIo.emit('menu:invalidated', data));

  return { localIo, cloudIo };
}
