/**
 * @pos/sync-protocol/envelope.ts
 * Typed sync envelope structures for PUSH and PULL protocols (Part 5.3).
 *
 * POST /api/v1/sync/push   → SyncPushPayload
 * GET  /api/v1/sync/pull   → SyncPullResponse
 */

// ─── Shared Types ─────────────────────────────────────────────────────────────

export type SyncOperation = 'insert' | 'update' | 'delete';

export type SyncResolution = 'device_won' | 'server_won' | 'merged' | 'rejected';

export interface SyncRecord {
  /** ULID of the record being synced */
  id: string;
  /** Database table name */
  table: string;
  /** Type of operation */
  op: SyncOperation;
  /** HLC timestamp of this event on the originating device */
  hlc: string;
  /** Full record payload (for insert/update) */
  payload: Record<string, unknown>;
  /** Optional parent ULID for child records (e.g. order_items → order) */
  parent_id?: string;
  /** How many times this record has been attempted */
  attempt?: number;
}

// ─── PUSH ─────────────────────────────────────────────────────────────────────

export interface SyncPushPayload {
  device_id: string;
  /** ULID batch identifier — idempotency key for the whole batch */
  batch_id: string;
  /** HLC high-water mark as of this push */
  hlc_high_water: string;
  /** SHA-256 of canonical JSON-serialized `records` array */
  checksum: string;
  /** Up to 100 records, ordered by HLC asc */
  records: SyncRecord[];
}

export interface SyncPushResult {
  id: string;
  status: 'accepted' | 'conflict' | 'rejected';
  /** Server's HLC for this record (on accepted/merged) */
  server_hlc?: string;
  /** Conflicting server record payload (when status = 'conflict') */
  conflict_with?: Record<string, unknown>;
  error?: string;
}

export interface SyncPushResponse {
  results: SyncPushResult[];
  server_hlc_high_water: string;
}

// ─── PULL ─────────────────────────────────────────────────────────────────────

export interface SyncPullResponse {
  records: SyncRecord[];
  /** Opaque cursor (HLC string) to pass as `since_hlc` in the next pull */
  next_cursor: string;
  has_more: boolean;
  /** Server wall-clock time for clock-skew detection */
  server_now: string;
  /** Optional D-003: Brand menu version snapshot if requested and updated */
  menu_version?: any;
}

// ─── Outbox (local SQLite table shape) ───────────────────────────────────────

export interface OutboxRow {
  id: string;              // ULID
  table_name: string;
  op: SyncOperation;
  record_id: string;       // ULID of the affected record
  hlc: string;
  payload_json: string;    // JSON string of the record
  parent_id: string | null;
  created_at: number;      // Unix ms
  attempts: number;
  last_error: string | null;
}
