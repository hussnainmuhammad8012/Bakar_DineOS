/**
 * packages/feature-flags/src/index.ts
 *
 * Evaluates feature flags for a tenant.
 *
 * Resolution priority (highest wins):
 *   1. superadmin_override  (set by superadmin per-client — kills or forces a flag)
 *   2. plan_defaults        (from the subscription plan)
 *   3. built-in defaults    (all OFF unless plan grants)
 *
 * This module is intentionally DB-agnostic. The caller fetches the raw rows
 * and passes them in so this package stays framework-free.
 */

export type FlagName = string;

export interface PlanFlags {
  [key: FlagName]: boolean;
}
export interface ClientOverrideRow {
  /** The correct column name is `feature_key` in `client_feature_overrides`. */
  feature_key: FlagName;
  is_enabled: boolean; // superadmin override value
}

export interface ResolvedFlags {
  /** Returns true when the flag is active for this tenant */
  isEnabled(flag: FlagName): boolean;
  /** Returns the full map for serialization */
  toMap(): Record<FlagName, boolean>;
}

// ─── Platform-wide defaults ────────────────────────────────────────────────────
// All features are OFF unless explicitly granted by plan or superadmin override.
export const PLATFORM_DEFAULTS: Record<FlagName, boolean> = {
  // Compliance — optional per user request
  fbr_compliance: false,
  pra_compliance: false,
  srb_compliance: false,
  kpra_compliance: false,
  bra_compliance: false,

  // Core POS features (always on for any paying client)
  inventory: true,
  delivery: true,
  loyalty: false,
  reviews: false,
  foodpanda: false,
  careem: false,
  cheetay: false,
  own_fleet: false,
  kitchen_display: true,
  customer_display: true,
  table_management: true,
  reservations: false,
  multi_brand: false,
  cost_management: true,
  reports_advanced: true,
  whatsapp_notifications: false,
};

/**
 * Resolves the effective feature flag set for a given tenant.
 *
 * @param planFlags        - defaults from the client's subscription plan
 * @param clientOverrides  - rows from `client_feature_overrides` table
 */
export function resolveFlags(
  planFlags: PlanFlags,
  clientOverrides: ClientOverrideRow[],
): ResolvedFlags {
  // Start from platform defaults
  const merged: Record<FlagName, boolean> = { ...PLATFORM_DEFAULTS };

  // Layer plan defaults on top
  for (const [key, val] of Object.entries(planFlags)) {
    merged[key] = val;
  }

  // Layer superadmin overrides — these ALWAYS win
  for (const row of clientOverrides) {
    merged[row.feature_key] = row.is_enabled;
  }

  return {
    isEnabled: (flag: FlagName) => merged[flag] ?? false,
    toMap: () => ({ ...merged }),
  };
}

/**
 * Convenience: given a raw flags map (tenant already resolved), returns a typed helper.
 * Used in API routes that read `tenant.resolved_flags` from the DB cache.
 */
export function fromMap(flags: Record<FlagName, boolean>): ResolvedFlags {
  return {
    isEnabled: (flag) => flags[flag] ?? false,
    toMap: () => ({ ...flags }),
  };
}
