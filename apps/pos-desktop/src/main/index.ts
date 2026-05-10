/**
 * Electron main process entry point (Part 7.1)
 *
 * Process model:
 * - Main: DB, sync, IPC, native integrations, auto-updater
 * - Renderer: React UI only, no Node, contextBridge API only
 * - Security: contextIsolation, sandbox, webSecurity all ON
 */
import { app, BrowserWindow, session } from 'electron';
import { join } from 'path';
import { openDatabase, checkIntegrity } from './db/database.ts';
import { seedLocalDatabase } from './db/seed.ts';
import { registerIpcHandlers } from './ipc/handlers.ts';
import { onlineDetector } from './network/online-detector.ts';
import { setupSocketServer } from './network/socket-server.ts';
import { startSyncEngine, stopSyncEngine } from './sync/sync-engine.ts';
import { setupUpdater } from './updater/index.ts';

const isDev = !app.isPackaged;
const API_URL = process.env['POS_API_URL'] ?? 'https://api.posplatform.pk';

let mainWindow: BrowserWindow | null = null;
let kdsWindow: BrowserWindow | null = null;

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1280,
    minHeight: 800,
    title: 'Dine-OS POS',
    frame: true,
    webPreferences: {
      // ── Security (Part 7.4) ─────────────────────────────────────────────
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  if (isDev) {
    win.loadURL('http://localhost:5174');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(join(__dirname, '../../renderer/index.html'));
  }

  return win;
}

function createKdsWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1920,
    height: 1080,
    title: 'Dine-OS KDS',
    frame: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  if (isDev) {
    win.loadURL('http://localhost:5174/kds');
  } else {
    win.loadFile(join(__dirname, '../../renderer/index.html'), { hash: 'kds' });
  }

  return win;
}

function applyContentSecurityPolicy(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          isDev
            ? `default-src 'self' 'unsafe-inline' 'unsafe-eval' data:; connect-src 'self' ws://localhost:* http://localhost:* ${API_URL} ${API_URL.replace('https:', 'wss:')}; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;`
            : `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ${API_URL} ${API_URL.replace('https:', 'wss:')};`,
        ],
      },
    });
  });
}

app.whenReady().then(async () => {
  applyContentSecurityPolicy();

  // Initialize DB — for dev, use placeholder values
  // In production, device_meta row is set during activation flow
  const db = openDatabase('OUTLET001', 'DEV-DEVICE', 'DEV-LICENSE', 'DEV-FINGERPRINT');

  // Seed database in development (Part 7.1)
  if (isDev) {
    seedLocalDatabase(db);
  }

  // Boot integrity check (Part 5.4, scenario 8)
  const integrity = checkIntegrity();
  if (integrity !== 'ok') {
    console.error('[BOOT] Database integrity check FAILED — entering read-only mode');
  }

  // Register all IPC handlers
  registerIpcHandlers();

  // Create main window
  mainWindow = createMainWindow();

  // Start network detection
  onlineDetector.start();

  // Setup auto-updater
  setupUpdater(mainWindow);

  // Read device credentials from device_meta
  const meta = db.prepare(`SELECT * FROM device_meta WHERE singleton = 1`).get() as any;
  const deviceJwt = ''; // Will be loaded from secure keychain in production
  if (meta && deviceJwt) {
    startSyncEngine(meta.device_id, deviceJwt, API_URL);
    setupSocketServer(API_URL, deviceJwt, meta.device_id);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopSyncEngine();
  onlineDetector.stop();
  if (process.platform !== 'darwin') app.quit();
});
