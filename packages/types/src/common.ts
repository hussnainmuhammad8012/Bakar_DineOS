// ─── Common utility types ────────────────────────────────────────────────────

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
}

export interface CursorPage<T> {
  data: T[];
  next_cursor: string | null;
  has_more: boolean;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    request_id: string;
  };
}

export interface ApiSuccess<T = void> {
  data: T;
  request_id: string;
}

// Money is always represented as a number with 2 decimal places in TypeScript.
// The DB stores NUMERIC(14,2). Never use floating-point arithmetic on money;
// use the tax-engine helpers which operate on integer paise (1 PKR = 100 paise).
export type PkrAmount = number;

// ULID: 26-char Crockford base32 string
export type Ulid = string;

// UUID v4
export type Uuid = string;

// ISO 8601 datetime string (always UTC)
export type IsoDatetime = string;

// ISO 8601 date string (YYYY-MM-DD)
export type IsoDate = string;

// Hybrid Logical Clock timestamp string: "<physical_ms>:<logical>:<device_id_short>"
export type HlcTimestamp = string;
