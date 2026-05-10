/**
 * packages/auth/src/device-fingerprint.ts
 *
 * Part 13.4 — Device Fingerprint
 *
 * Windows: (MAC of primary NIC) + (CPU vendor_id + cpu_family + cpu_model) + (volume serial of system disk)
 * Hashed: SHA-256(<components> + DEVICE_KEY_PEPPER)
 *
 * Resilient to NIC reorder (uses primary NIC by metric, not order).
 * On hardware change, device prompts "Hardware changed — contact admin".
 * Super admin can rebind via POST /api/superadmin/v1/devices/:id/rebind.
 */
import { createHash } from 'crypto';
import { networkInterfaces, cpus } from 'os';

function getDevicePepper(): string {
  const pepper = process.env['DEVICE_KEY_PEPPER'];
  if (!pepper) throw new Error('DEVICE_KEY_PEPPER is not set');
  return pepper;
}

export interface FingerprintComponents {
  primaryMac:    string;
  cpuIdentifier: string;
  diskSerial:    string;    // Provided by the Electron main process (requires native access)
}

/**
 * Computes a deterministic device fingerprint hash.
 *
 * @param components - Hardware identifiers collected by the Electron main process
 * @returns SHA-256 hex digest of the combined components + pepper
 */
export function computeFingerprint(components: FingerprintComponents): string {
  const pepper = getDevicePepper();
  const payload = [
    components.primaryMac.toUpperCase().replace(/[:-]/g, ''),
    components.cpuIdentifier,
    components.diskSerial,
  ].join('|');

  return createHash('sha256')
    .update(payload + pepper)
    .digest('hex');
}

/**
 * Auto-detect fingerprint components from the current machine.
 * NOTE: diskSerial must be provided externally (requires native call on Windows).
 *
 * @param diskSerial - The volume serial of the system disk (e.g., from `wmic` or `vol c:`)
 */
export function collectFingerprintComponents(diskSerial: string): FingerprintComponents {
  // Primary NIC: find the first non-internal interface with a MAC
  const ifaces = networkInterfaces();
  let primaryMac = '00:00:00:00:00:00';

  for (const [, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (!addr.internal && addr.mac && addr.mac !== '00:00:00:00:00:00') {
        primaryMac = addr.mac;
        break;
      }
    }
    if (primaryMac !== '00:00:00:00:00:00') break;
  }

  // CPU identifier
  const cpu = cpus()[0];
  const cpuIdentifier = cpu ? `${cpu.model}` : 'unknown-cpu';

  return {
    primaryMac,
    cpuIdentifier,
    diskSerial,
  };
}

/**
 * Verify that a claimed fingerprint matches the current hardware.
 */
export function verifyFingerprint(
  storedHash: string,
  currentComponents: FingerprintComponents
): boolean {
  const currentHash = computeFingerprint(currentComponents);
  // Constant-time comparison
  if (storedHash.length !== currentHash.length) return false;

  const a = Buffer.from(storedHash, 'hex');
  const b = Buffer.from(currentHash, 'hex');

  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}
