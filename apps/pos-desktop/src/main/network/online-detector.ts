/**
 * Online detector — dual-channel network detection (Part 5.5 / 7.1)
 *
 * Strategy:
 * - (a) net.isOnline from Electron
 * - (b) HEAD /health to cloud API every 60s
 * Both must succeed within last 90s to be considered online.
 *
 * Emits: pos:network:online | pos:network:offline to all renderer windows.
 */
import { net, BrowserWindow } from 'electron';
import { EventEmitter } from 'events';

const CLOUD_HEALTH_URL = process.env['POS_API_URL']
  ? `${process.env['POS_API_URL']}/health`
  : 'https://api.posplatform.pk/health';

const PROBE_INTERVAL_MS = 60_000;
const ONLINE_WINDOW_MS = 90_000;

class OnlineDetector extends EventEmitter {
  private lastProbeSuccess = 0;
  private isCurrentlyOnline = false;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  start(): void {
    this.probe(); // immediate first probe
    this.intervalHandle = setInterval(() => this.probe(), PROBE_INTERVAL_MS);
  }

  stop(): void {
    if (this.intervalHandle) clearInterval(this.intervalHandle);
  }

  get isOnline(): boolean {
    return this.isCurrentlyOnline;
  }

  private async probe(): Promise<void> {
    const electronOnline = net.isOnline();
    if (!electronOnline) {
      this.setOnline(false);
      return;
    }

    try {
      // Use Electron's net module (honours system proxy, TLS pinning possible)
      const response = await new Promise<{ ok: boolean }>((resolve, reject) => {
        const req = net.request({ method: 'HEAD', url: CLOUD_HEALTH_URL });
        req.on('response', (resp) => resolve({ ok: resp.statusCode === 200 }));
        req.on('error', reject);
        setTimeout(() => reject(new Error('timeout')), 5000);
        req.end();
      });

      if (response.ok) {
        this.lastProbeSuccess = Date.now();
        this.setOnline(true);
      } else {
        this.checkWindowExpiry();
      }
    } catch {
      this.checkWindowExpiry();
    }
  }

  private checkWindowExpiry(): void {
    const elapsed = Date.now() - this.lastProbeSuccess;
    if (elapsed > ONLINE_WINDOW_MS) {
      this.setOnline(false);
    }
  }

  private setOnline(online: boolean): void {
    if (online === this.isCurrentlyOnline) return;
    this.isCurrentlyOnline = online;
    const channel = online ? 'pos:network:online' : 'pos:network:offline';
    this.emit(online ? 'online' : 'offline');
    BrowserWindow.getAllWindows().forEach(win => win.webContents.send(channel));
  }
}

export const onlineDetector = new OnlineDetector();
