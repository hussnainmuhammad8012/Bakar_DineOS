/**
 * packages/reports-engine/src/types.ts
 *
 * Part 14.0 — Report Engine Type System
 *
 * Every report implements the Report<TFilters, TRow> interface.
 * This ensures uniform filtering, pagination, offline-gap awareness,
 * and export format support across all 47 reports.
 */
import { z } from 'zod';
import type { Pool } from 'pg';

// ─── Report categories ────────────────────────────────────────────────────────
export type ReportCategory =
  | 'sales' | 'orders' | 'variants' | 'items'
  | 'finance' | 'due' | 'inventory'
  | 'delivery' | 'loyalty' | 'reviews'
  | 'compliance' | 'cancelled';

export type ExportFormat = 'csv' | 'pdf' | 'json';

// ─── Column definition ───────────────────────────────────────────────────────
export interface ColumnDef<TRow> {
  key: keyof TRow & string;
  label_en: string;
  label_ur?: string;
  type: 'string' | 'number' | 'currency' | 'date' | 'boolean' | 'percentage';
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  /** If true, this column is summed in the totals row */
  summable?: boolean;
}

// ─── Offline gap info ─────────────────────────────────────────────────────────
export interface OfflineGapDay {
  outlet_id: string;
  outlet_name: string;
  date: string;   // YYYY-MM-DD
}

// ─── Tenant context (injected by the API handler) ─────────────────────────────
export interface TenantContext {
  tenant_id:     string;
  user_id:       string;
  pool:          Pool;         // read-replica pool
  timezone:      string;       // default 'Asia/Karachi'
  outlet_scope:  string[];     // user's permitted outlet_ids
}

// ─── Report result ────────────────────────────────────────────────────────────
export interface ReportResult<TRow> {
  rows:            TRow[];
  totals:          Partial<TRow> & { _aggregates: Record<string, number> };
  offlineGapDays:  OfflineGapDay[];
  generated_at:    string;     // ISO timestamp in tenant TZ
  total_rows:      number;
}

// ─── Report interface (every report file exports this) ────────────────────────
export interface Report<TFilters, TRow> {
  key:            string;
  title:          { en: string; ur: string };
  category:       ReportCategory;
  defaultEnabled: true;
  permissions:    string[];
  filtersSchema:  z.ZodSchema<TFilters>;
  columns:        ColumnDef<TRow>[];
  build:          (filters: TFilters, ctx: TenantContext) => Promise<ReportResult<TRow>>;
  exportFormats:  ExportFormat[];
}

// ─── Common filter schemas ────────────────────────────────────────────────────
export const baseFiltersSchema = z.object({
  from:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD'),
  to:          z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD'),
  outlet_ids:  z.array(z.string().uuid()).optional(),
  brand_ids:   z.array(z.string().uuid()).optional(),
});

export const salesFiltersSchema = baseFiltersSchema.extend({
  order_types: z.array(z.enum(['dine_in', 'takeaway', 'delivery', 'advance', 'catering'])).optional(),
});

export const orderFiltersSchema = baseFiltersSchema.extend({
  order_types:     z.array(z.string()).optional(),
  status:          z.array(z.string()).optional(),
  payment_method:  z.array(z.string()).optional(),
  user_ids:        z.array(z.string().uuid()).optional(),
});

export const itemFiltersSchema = baseFiltersSchema.extend({
  category_ids: z.array(z.string().uuid()).optional(),
  order_types:  z.array(z.string()).optional(),
});

export const financeFiltersSchema = baseFiltersSchema.extend({
  order_types: z.array(z.string()).optional(),
});

export type BaseFilters     = z.infer<typeof baseFiltersSchema>;
export type SalesFilters    = z.infer<typeof salesFiltersSchema>;
export type OrderFilters    = z.infer<typeof orderFiltersSchema>;
export type ItemFilters     = z.infer<typeof itemFiltersSchema>;
export type FinanceFilters  = z.infer<typeof financeFiltersSchema>;
