/**
 * packages/feature-flags/src/server.ts
 *
 * Server-side feature-flag resolution using Drizzle ORM via @pos/db/client.
 *
 * This module replaces the buggy getEnabledFlags() that was in apps/api/src/db.ts.
 * The old implementation queried a non-existent column `flag_name` instead of
 * the correct `feature_key` (see packages/db/src/schema/tenants.ts).
 *
 * Resolution priority (highest wins):
 *   1. client_feature_overrides.is_enabled  (superadmin per-client override)
 *   2. subscription_plans.feature_defaults  (plan defaults)
 *   3. PLATFORM_DEFAULTS                    (all-off unless plan grants)
 */
import { eq } from 'drizzle-orm';
import { getDb } from '@pos/db/client';
import { clientFeatureOverrides, clients, subscriptionPlans } from '@pos/db/schema';

/**
 * Returns the set of enabled feature-flag keys for a tenant,
 * resolving plan defaults + superadmin overrides.
 *
 * Uses `feature_key` (the correct column name in `client_feature_overrides`).
 *
 * @param tenantId - UUID of the client (tenant)
 * @returns Array of enabled feature-flag key strings
 */
export async function getEnabledFlags(tenantId: string): Promise<string[]> {
  const db = getDb();

  // 1. Fetch per-client overrides (highest priority)
  //    Uses the correct column: feature_key (not flag_name)
  const overrides = await db
    .select({
      featureKey: clientFeatureOverrides.featureKey,
      isEnabled: clientFeatureOverrides.isEnabled,
    })
    .from(clientFeatureOverrides)
    .where(eq(clientFeatureOverrides.clientId, tenantId));

  // 2. Fetch plan-level feature defaults from subscription plan
  const planRows = await db
    .select({
      featureDefaults: subscriptionPlans.featureDefaults,
    })
    .from(clients)
    .innerJoin(
      subscriptionPlans,
      eq(subscriptionPlans.id, clients.subscriptionPlanId),
    )
    .where(eq(clients.id, tenantId))
    .limit(1);

  const planFlags = (planRows[0]?.featureDefaults ?? {}) as Record<string, boolean>;

  // 3. Merge: overrides win over plan defaults
  const merged: Record<string, boolean> = { ...planFlags };
  for (const row of overrides) {
    merged[row.featureKey] = row.isEnabled;
  }

  return Object.entries(merged)
    .filter(([, v]) => v === true)
    .map(([k]) => k);
}
