/**
 * Electron preload script (Part 7.1 — preload.ts)
 *
 * Security model:
 * - contextIsolation: true
 * - nodeIntegration: false
 * - sandbox: true
 * - All IPC passes through this file only via contextBridge.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { IPCContracts, InvokeChannels, SendChannels } from '@pos/ipc-contracts';

const api: IPCContracts = {
  invoke: <K extends keyof InvokeChannels>(
    channel: K,
    payload: InvokeChannels[K][0]
  ): Promise<InvokeChannels[K][1]> => {
    return ipcRenderer.invoke(channel as string, payload) as Promise<InvokeChannels[K][1]>;
  },

  on: <K extends keyof SendChannels>(
    channel: K,
    cb: (payload: SendChannels[K]) => void
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: unknown) => {
      cb(payload as SendChannels[K]);
    };
    ipcRenderer.on(channel as string, handler);
    return () => ipcRenderer.off(channel as string, handler);
  },
};

contextBridge.exposeInMainWorld('pos', api);

// Make TypeScript happy in the renderer global scope
declare global {
  interface Window {
    pos: IPCContracts;
  }
}
