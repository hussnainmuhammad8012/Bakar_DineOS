/**
 * @pos/sync-protocol/hlc.ts
 * Hybrid Logical Clock (HLC) as specified in Part 5.3.
 *
 * Format: `<physical_ms>:<logical_counter>:<device_id_short>`
 *
 * Why HLC over Lamport:
 * - HLC gives physical time within a bound (<1s drift typical).
 * - Makes debugging and reports time-coherent.
 * - Pure Lamport loses wall-clock entirely.
 */

export class HLC {
  private lastPhysical = 0;
  private logical = 0;

  constructor(private deviceId: string) {}

  /** Produce a new HLC timestamp for a local event */
  tick(): string {
    const now = Date.now();
    if (now > this.lastPhysical) {
      this.lastPhysical = now;
      this.logical = 0;
    } else {
      this.logical += 1;
    }
    return `${this.lastPhysical}:${this.logical}:${this.deviceId.slice(0, 8)}`;
  }

  /**
   * Observe a remote HLC (from an incoming sync record) and advance our clock.
   * This ensures our next `tick()` is causally AFTER the remote event.
   */
  observe(remote: string): void {
    const parts = remote.split(':');
    const rp = parseInt(parts[0]!, 10);
    const rl = parseInt(parts[1]!, 10);
    const now = Date.now();
    const maxPhys = Math.max(this.lastPhysical, rp, now);

    if (maxPhys === this.lastPhysical && maxPhys === rp) {
      this.logical = Math.max(this.logical, rl) + 1;
    } else if (maxPhys === this.lastPhysical) {
      this.logical += 1;
    } else if (maxPhys === rp) {
      this.logical = rl + 1;
    } else {
      this.logical = 0;
    }
    this.lastPhysical = maxPhys;
  }

  /** Compare two HLC strings. Returns negative, zero, or positive. */
  static compare(a: string, b: string): number {
    const [ap, al] = a.split(':').map(Number);
    const [bp, bl] = b.split(':').map(Number);
    if (ap !== bp) return (ap ?? 0) - (bp ?? 0);
    return (al ?? 0) - (bl ?? 0);
  }

  /** Returns the greater of two HLC strings */
  static max(a: string, b: string): string {
    return HLC.compare(a, b) >= 0 ? a : b;
  }

  /** Serialise current state for persistence */
  serialize(): { lastPhysical: number; logical: number } {
    return { lastPhysical: this.lastPhysical, logical: this.logical };
  }

  /** Restore from persisted state */
  restore(state: { lastPhysical: number; logical: number }): void {
    this.lastPhysical = state.lastPhysical;
    this.logical = state.logical;
  }
}
