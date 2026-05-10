/**
 * Conflict Detector Utility
 * Detects orphaned outlet overrides when applying new menu versions
 * Part of D-003 Brand-Level Menu Manager feature
 */

import type { ParsedMenu } from './menu-parser';

// ─── Type Definitions ─────────────────────────────────────────────────────────

export interface OutletOverride {
  id: string;
  outletId: string;
  menuItemId: string;
  variantId?: string | undefined;
  overridePricePkr?: number | undefined;
  isAvailable?: boolean | undefined;
}

export interface OrphanedOverride {
  overrideId: string;
  menuItemId: string;
  variantId?: string | undefined;
  reason: 'item_removed' | 'variant_removed';
  itemName?: string | undefined;
  variantName?: string | undefined;
}

// ─── Conflict Detection Functions ─────────────────────────────────────────────

/**
 * Detect orphaned overrides when applying a new menu version
 * @param currentVersion - Current menu version
 * @param newVersion - New menu version to be applied
 * @param outletOverrides - Outlet-specific overrides
 * @returns Array of orphaned overrides that need to be removed
 */
export function detectOrphanedOverrides(
  currentVersion: ParsedMenu,
  newVersion: ParsedMenu,
  outletOverrides: OutletOverride[]
): OrphanedOverride[] {
  const orphaned: OrphanedOverride[] = [];

  // Build sets of valid IDs in the new version
  const newItemIds = new Set(newVersion.items.map((item) => item.id));
  const newVariantIds = new Set(newVersion.variants.map((variant) => variant.id));

  // Build maps for item and variant names (for better error messages)
  const currentItemNames = new Map(currentVersion.items.map((item) => [item.id, item.name]));
  const currentVariantNames = new Map(currentVersion.variants.map((variant) => [variant.id, variant.name]));

  // Check each override
  for (const override of outletOverrides) {
    // Check if the item still exists in the new version
    if (!newItemIds.has(override.menuItemId)) {
      orphaned.push({
        overrideId: override.id,
        menuItemId: override.menuItemId,
        variantId: override.variantId,
        reason: 'item_removed',
        itemName: currentItemNames.get(override.menuItemId),
      });
      continue;
    }

    // If override is for a specific variant, check if variant still exists
    if (override.variantId && !newVariantIds.has(override.variantId)) {
      orphaned.push({
        overrideId: override.id,
        menuItemId: override.menuItemId,
        variantId: override.variantId,
        reason: 'variant_removed',
        itemName: currentItemNames.get(override.menuItemId),
        variantName: currentVariantNames.get(override.variantId),
      });
    }
  }

  return orphaned;
}

/**
 * Get a summary of orphaned overrides for display
 * @param orphaned - Array of orphaned overrides
 * @returns Summary object with counts and details
 */
export function getOrphanedOverridesSummary(orphaned: OrphanedOverride[]) {
  const itemsRemoved = orphaned.filter((o) => o.reason === 'item_removed').length;
  const variantsRemoved = orphaned.filter((o) => o.reason === 'variant_removed').length;

  return {
    total: orphaned.length,
    itemsRemoved,
    variantsRemoved,
    details: orphaned.map((o) => ({
      overrideId: o.overrideId,
      reason: o.reason,
      itemName: o.itemName || 'Unknown Item',
      variantName: o.variantName,
    })),
  };
}

/**
 * Check if applying a new version would create conflicts
 * @param currentVersion - Current menu version
 * @param newVersion - New menu version to be applied
 * @param outletOverrides - Outlet-specific overrides
 * @returns True if there are conflicts, false otherwise
 */
export function hasConflicts(
  currentVersion: ParsedMenu,
  newVersion: ParsedMenu,
  outletOverrides: OutletOverride[]
): boolean {
  const orphaned = detectOrphanedOverrides(currentVersion, newVersion, outletOverrides);
  return orphaned.length > 0;
}
