/**
 * Menu Pretty Printer Utility
 * Formats menu objects into human-readable JSON with consistent structure
 * Part of D-003 Brand-Level Menu Manager feature
 */

import type { ParsedMenu } from './menu-parser';

/**
 * Format menu object into pretty-printed JSON
 * @param menu - Parsed menu object
 * @returns Formatted JSON string with consistent indentation and field ordering
 */
export function prettyPrintMenu(menu: ParsedMenu): string {
  // Create ordered structure for consistent output
  const orderedMenu = {
    categories: menu.categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      imageUrl: cat.imageUrl,
      colorHex: cat.colorHex,
      sortOrder: cat.sortOrder,
    })),
    items: menu.items.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      basePricePkr: item.basePricePkr,
      sku: item.sku,
      hasVariants: item.hasVariants,
      sortOrder: item.sortOrder,
    })),
    variants: menu.variants.map((variant) => ({
      id: variant.id,
      menuItemId: variant.menuItemId,
      name: variant.name,
      pricePkr: variant.pricePkr,
      sku: variant.sku,
      sortOrder: variant.sortOrder,
    })),
    modifierGroups: menu.modifierGroups.map((group) => ({
      id: group.id,
      name: group.name,
      isRequired: group.isRequired,
      minSelections: group.minSelections,
      maxSelections: group.maxSelections,
    })),
    modifiers: menu.modifiers.map((modifier) => ({
      id: modifier.id,
      groupId: modifier.groupId,
      name: modifier.name,
      pricePkr: modifier.pricePkr,
      sortOrder: modifier.sortOrder,
    })),
    itemModifierGroups: menu.itemModifierGroups.map((assoc) => ({
      menuItemId: assoc.menuItemId,
      modifierGroupId: assoc.modifierGroupId,
      sortOrder: assoc.sortOrder,
    })),
  };

  // Format with 2-space indentation
  return JSON.stringify(orderedMenu, null, 2);
}

/**
 * Format menu object into compact JSON (no whitespace)
 * @param menu - Parsed menu object
 * @returns Compact JSON string
 */
export function compactPrintMenu(menu: ParsedMenu): string {
  const orderedMenu = {
    categories: menu.categories,
    items: menu.items,
    variants: menu.variants,
    modifierGroups: menu.modifierGroups,
    modifiers: menu.modifiers,
    itemModifierGroups: menu.itemModifierGroups,
  };

  return JSON.stringify(orderedMenu);
}
