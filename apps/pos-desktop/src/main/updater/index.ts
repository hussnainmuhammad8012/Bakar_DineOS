import { autoUpdater } from 'electron-updater';
import { BrowserWindow } from 'electron';

export function setupUpdater(mainWindow: BrowserWindow) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    mainWindow.webContents.send('pos:update:available', { version: info.version });
  });

  autoUpdater.on('update-downloaded', (info) => {
    mainWindow.webContents.send('pos:update:ready_to_install', { version: info.version });
  });

  // Check on boot
  autoUpdater.checkForUpdatesAndNotify().catch(console.error);

  // Check every 4 hours
  setInterval(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(console.error);
  }, 4 * 60 * 60 * 1000);
}
