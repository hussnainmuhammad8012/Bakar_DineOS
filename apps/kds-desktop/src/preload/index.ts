import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('kds', {
  bumpTicket: (ticketId: string) => ipcRenderer.invoke('kds:ticket:bump', ticketId),
  on: (channel: string, cb: (...args: any[]) => void) => {
    const listener = (_: Electron.IpcRendererEvent, ...args: any[]) => cb(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});
