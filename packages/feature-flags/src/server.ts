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
import { eq } from "drizzle-orm";
import { getDb } from "@pos/db/client";
import { clientFeatureOverrides, clients, subscriptionPlans } from "@pos/db/schema";
import { resolveFlags, type ClientOverrideRow } from "./index.ts";

async function loadPlanAndOverrides(tenantId: string): Promise<{
  planFlags: Record<string, boolean>;
  clientOverrides: ClientOverrideRow[];
}> {
  const db = getDb();

  const overrides = await db
    .select({
      featureKey: clientFeatureOverrides.featureKey,
      isEnabled: clientFeatureOverrides.isEnabled,
    })
    .from(clientFeatureOverrides)
    .where(eq(clientFeatureOverrides.clientId, tenantId));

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

  const clientOverrides: ClientOverrideRow[] = overrides.map((row) => ({
    feature_key: row.featureKey,
    is_enabled: row.isEnabled,
  }));

  return { planFlags, clientOverrides };
}

/**
 * Non-null when the tenant must not access gated features (suspended, missing, etc.).
 */
export async function getTenantLicenseBlockReason(
  tenantId: string,
): Promise<string | null> {
  const db = getDb();
  const row = await db
    .select({
      status: clients.status,
      subscriptionStatus: clients.subscriptionStatus,
    })
    .from(clients)
    .where(eq(clients.id, tenantId))
    .limit(1);

  const c = row[0];
  if (!c) return "tenant_not_found";
  if (c.status === "suspended" || c.status === "cancelled") {
    return `client_${c.status}`;
  }
  if (
    c.subscriptionStatus === "suspended" ||
    c.subscriptionStatus === "cancelled" ||
    c.subscriptionStatus === "past_due"
  ) {
    return `subscription_${c.subscriptionStatus}`;
  }
  return null;
}

/**
 * Single-feature check for API license-gate middleware: merges plan, overrides,
 * and {@link import('./index.ts').PLATFORM_DEFAULTS}, after license state checks.
 */
export async function evaluateFeatureGate(
  tenantId: string,
  featureKey: string,
): Promise<boolean> {
  const block = await getTenantLicenseBlockReason(tenantId);
  if (block) return false;

  const { planFlags, clientOverrides } = await loadPlanAndOverrides(tenantId);
  const resolved = resolveFlags(planFlags, clientOverrides);
  return resolved.isEnabled(featureKey);
}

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
  const { planFlags, clientOverrides } = await loadPlanAndOverrides(tenantId);
  const merged = resolveFlags(planFlags, clientOverrides).toMap();
  return Object.entries(merged)
    .filter(([, v]) => v === true)
    .map(([k]) => k);
}
