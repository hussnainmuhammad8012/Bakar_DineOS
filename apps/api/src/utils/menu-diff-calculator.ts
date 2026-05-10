/**
 * Menu Diff Calculator Utility
 * Calculates differences between two menu versions
 * Part of D-003 Brand-Level Menu Manager feature
 */

import type { ParsedMenu, MenuCategory, MenuItem, ItemVariant, ModifierGroup, Modifier } from './menu-parser';

// ─── Type Definitions ─────────────────────────────────────────────────────────

export interface CategoryDiff {
  id: string;
  name: string;
  changes?: {
    name?: { old: string; new: string } | undefined;
    description?: { old?: string | undefined; new?: string | undefined } | undefined;
    sortOrder?: { old: number; new: number } | undefined;
  } | undefined;
}

export interface ItemDiff {
  id: string;
  name: string;
  changes?: {
    name?: { old: string; new: string } | undefined;
    basePricePkr?: { old: number; new: number } | undefined;
    description?: { old?: string | undefined; new?: string | undefined } | undefined;
    categoryId?: { old: string; new: string } | undefined;
    sortOrder?: { old: number; new: number } | undefined;
  } | undefined;
}

export interface VariantDiff {
  id: string;
  name: string;
  menuItemId: string;
  changes?: {
    name?: { old: string; new: string };
    pricePkr?: { old: number; new: number };
    sortOrder?: { old: number; new: number };
  };
}

export interface ModifierGroupDiff {
  id: string;
  name: string;
  changes?: {
    name?: { old: string; new: string };
    minSelections?: { old: number; new: number };
    maxSelections?: { old: number; new: number };
    isRequired?: { old: boolean; new: boolean };
  };
}

export interface ModifierDiff {
  id: string;
  name: string;
  groupId: string;
  changes?: {
    name?: { old: string; new: string };
    pricePkr?: { old: number; new: number };
    sortOrder?: { old: number; new: number };
  };
}

export interface MenuDiff {
  categories: {
    added: MenuCategory[];
    removed: MenuCategory[];
    modified: CategoryDiff[];
  };
  items: {
    added: MenuItem[];
    removed: MenuItem[];
    modified: ItemDiff[];
  };
  variants: {
    added: ItemVariant[];
    removed: ItemVariant[];
    modified: VariantDiff[];
  };
  modifierGroups: {
    added: ModifierGroup[];
    removed: ModifierGroup[];
    modified: ModifierGroupDiff[];
  };
  modifiers: {
    added: Modifier[];
    removed: Modifier[];
    modified: ModifierDiff[];
  };
}

// ─── Diff Calculator Functions ────────────────────────────────────────────────

/**
 * Calculate differences between two menu versions
 * @param oldVersion - Previous menu version
 * @param newVersion - New menu version
 * @returns MenuDiff object with added, removed, and modified entities
 */
export function calculateDiff(oldVersion: ParsedMenu, newVersion: ParsedMenu): MenuDiff {
  const startTime = Date.now();

  const diff: MenuDiff = {
    categories: calculateCategoryDiff(oldVersion.categories, newVersion.categories),
    items: calculateItemDiff(oldVersion.items, newVersion.items),
    variants: calculateVariantDiff(oldVersion.variants, newVersion.variants),
    modifierGroups: calculateModifierGroupDiff(oldVersion.modifierGroups, newVersion.modifierGroups),
    modifiers: calculateModifierDiff(oldVersion.modifiers, newVersion.modifiers),
  };

  const duration = Date.now() - startTime;
  
  // Performance requirement: < 1 second for 500+ items
  if (duration > 1000) {
    console.warn(`Menu diff calculation took ${duration}ms (exceeds 1s threshold)`);
  }

  return diff;
}

function calculateCategoryDiff(oldCategories: MenuCategory[], newCategories: MenuCategory[]) {
  const oldMap = new Map(oldCategories.map((c) => [c.id, c]));
  const newMap = new Map(newCategories.map((c) => [c.id, c]));

  const added: MenuCategory[] = [];
  const removed: MenuCategory[] = [];
  const modified: CategoryDiff[] = [];

  // Find added and modified categories
  for (const newCat of newCategories) {
    const oldCat = oldMap.get(newCat.id);
    if (!oldCat) {
      added.push(newCat);
    } else {
      const changes: CategoryDiff['changes'] = {};
      let hasChanges = false;

      if (oldCat.name !== newCat.name) {
        changes.name = { old: oldCat.name, new: newCat.name };
        hasChanges = true;
      }
      if (oldCat.description !== newCat.description) {
        changes.description = { old: oldCat.description, new: newCat.description };
        hasChanges = true;
      }
      if (oldCat.sortOrder !== newCat.sortOrder) {
        changes.sortOrder = { old: oldCat.sortOrder, new: newCat.sortOrder };
        hasChanges = true;
      }

      if (hasChanges) {
        modified.push({
          id: newCat.id,
          name: newCat.name,
          changes,
        });
      }
    }
  }

  // Find removed categories
  for (const oldCat of oldCategories) {
    if (!newMap.has(oldCat.id)) {
      removed.push(oldCat);
    }
  }

  return { added, removed, modified };
}

function calculateItemDiff(oldItems: MenuItem[], newItems: MenuItem[]) {
  const oldMap = new Map(oldItems.map((i) => [i.id, i]));
  const newMap = new Map(newItems.map((i) => [i.id, i]));

  const added: MenuItem[] = [];
  const removed: MenuItem[] = [];
  const modified: ItemDiff[] = [];

  // Find added and modified items
  for (const newItem of newItems) {
    const oldItem = oldMap.get(newItem.id);
    if (!oldItem) {
      added.push(newItem);
    } else {
      const changes: ItemDiff['changes'] = {};
      let hasChanges = false;

      if (oldItem.name !== newItem.name) {
        changes.name = { old: oldItem.name, new: newItem.name };
        hasChanges = true;
      }
      if (oldItem.basePricePkr !== newItem.basePricePkr) {
        changes.basePricePkr = { old: oldItem.basePricePkr, new: newItem.basePricePkr };
        hasChanges = true;
      }
      if (oldItem.description !== newItem.description) {
        changes.description = { old: oldItem.description, new: newItem.description };
        hasChanges = true;
      }
      if (oldItem.categoryId !== newItem.categoryId) {
        changes.categoryId = { old: oldItem.categoryId, new: newItem.categoryId };
        hasChanges = true;
      }
      if (oldItem.sortOrder !== newItem.sortOrder) {
        changes.sortOrder = { old: oldItem.sortOrder, new: newItem.sortOrder };
        hasChanges = true;
      }

      if (hasChanges) {
        modified.push({
          id: newItem.id,
          name: newItem.name,
          changes,
        });
      }
    }
  }

  // Find removed items
  for (const oldItem of oldItems) {
    if (!newMap.has(oldItem.id)) {
      removed.push(oldItem);
    }
  }

  return { added, removed, modified };
}

function calculateVariantDiff(oldVariants: ItemVariant[], newVariants: ItemVariant[]) {
  const oldMap = new Map(oldVariants.map((v) => [v.id, v]));
  const newMap = new Map(newVariants.map((v) => [v.id, v]));

  const added: ItemVariant[] = [];
  const removed: ItemVariant[] = [];
  const modified: VariantDiff[] = [];

  // Find added and modified variants
  for (const newVariant of newVariants) {
    const oldVariant = oldMap.get(newVariant.id);
    if (!oldVariant) {
      added.push(newVariant);
    } else {
      const changes: VariantDiff['changes'] = {};
      let hasChanges = false;

      if (oldVariant.name !== newVariant.name) {
        changes.name = { old: oldVariant.name, new: newVariant.name };
        hasChanges = true;
      }
      if (oldVariant.pricePkr !== newVariant.pricePkr) {
        changes.pricePkr = { old: oldVariant.pricePkr, new: newVariant.pricePkr };
        hasChanges = true;
      }
      if (oldVariant.sortOrder !== newVariant.sortOrder) {
        changes.sortOrder = { old: oldVariant.sortOrder, new: newVariant.sortOrder };
        hasChanges = true;
      }

      if (hasChanges) {
        modified.push({
          id: newVariant.id,
          name: newVariant.name,
          menuItemId: newVariant.menuItemId,
          changes,
        });
      }
    }
  }

  // Find removed variants
  for (const oldVariant of oldVariants) {
    if (!newMap.has(oldVariant.id)) {
      removed.push(oldVariant);
    }
  }

  return { added, removed, modified };
}

function calculateModifierGroupDiff(oldGroups: ModifierGroup[], newGroups: ModifierGroup[]) {
  const oldMap = new Map(oldGroups.map((g) => [g.id, g]));
  const newMap = new Map(newGroups.map((g) => [g.id, g]));

  const added: ModifierGroup[] = [];
  const removed: ModifierGroup[] = [];
  const modified: ModifierGroupDiff[] = [];

  // Find added and modified groups
  for (const newGroup of newGroups) {
    const oldGroup = oldMap.get(newGroup.id);
    if (!oldGroup) {
      added.push(newGroup);
    } else {
      const changes: ModifierGroupDiff['changes'] = {};
      let hasChanges = false;

      if (oldGroup.name !== newGroup.name) {
        changes.name = { old: oldGroup.name, new: newGroup.name };
        hasChanges = true;
      }
      if (oldGroup.minSelections !== newGroup.minSelections) {
        changes.minSelections = { old: oldGroup.minSelections, new: newGroup.minSelections };
        hasChanges = true;
      }
      if (oldGroup.maxSelections !== newGroup.maxSelections) {
        changes.maxSelections = { old: oldGroup.maxSelections, new: newGroup.maxSelections };
        hasChanges = true;
      }
      if (oldGroup.isRequired !== newGroup.isRequired) {
        changes.isRequired = { old: oldGroup.isRequired, new: newGroup.isRequired };
        hasChanges = true;
      }

      if (hasChanges) {
        modified.push({
          id: newGroup.id,
          name: newGroup.name,
          changes,
        });
      }
    }
  }

  // Find removed groups
  for (const oldGroup of oldGroups) {
    if (!newMap.has(oldGroup.id)) {
      removed.push(oldGroup);
    }
  }

  return { added, removed, modified };
}

function calculateModifierDiff(oldModifiers: Modifier[], newModifiers: Modifier[]) {
  const oldMap = new Map(oldModifiers.map((m) => [m.id, m]));
  const newMap = new Map(newModifiers.map((m) => [m.id, m]));

  const added: Modifier[] = [];
  const removed: Modifier[] = [];
  const modified: ModifierDiff[] = [];

  // Find added and modified modifiers
  for (const newModifier of newModifiers) {
    const oldModifier = oldMap.get(newModifier.id);
    if (!oldModifier) {
      added.push(newModifier);
    } else {
      const changes: ModifierDiff['changes'] = {};
      let hasChanges = false;

      if (oldModifier.name !== newModifier.name) {
        changes.name = { old: oldModifier.name, new: newModifier.name };
        hasChanges = true;
      }
      if (oldModifier.pricePkr !== newModifier.pricePkr) {
        changes.pricePkr = { old: oldModifier.pricePkr, new: newModifier.pricePkr };
        hasChanges = true;
      }
      if (oldModifier.sortOrder !== newModifier.sortOrder) {
        changes.sortOrder = { old: oldModifier.sortOrder, new: newModifier.sortOrder };
        hasChanges = true;
      }

      if (hasChanges) {
        modified.push({
          id: newModifier.id,
          name: newModifier.name,
          groupId: newModifier.groupId,
          changes,
        });
      }
    }
  }

  // Find removed modifiers
  for (const oldModifier of oldModifiers) {
    if (!newMap.has(oldModifier.id)) {
      removed.push(oldModifier);
    }
  }

  return { added, removed, modified };
}

/**
 * Get a summary of the diff for display purposes
 * @param diff - MenuDiff object
 * @returns Summary object with counts
 */
export function getDiffSummary(diff: MenuDiff) {
  return {
    categories: {
      added: diff.categories.added.length,
      removed: diff.categories.removed.length,
      modified: diff.categories.modified.length,
    },
    items: {
      added: diff.items.added.length,
      removed: diff.items.removed.length,
      modified: diff.items.modified.length,
    },
    variants: {
      added: diff.variants.added.length,
      removed: diff.variants.removed.length,
      modified: diff.variants.modified.length,
    },
    modifierGroups: {
      added: diff.modifierGroups.added.length,
      removed: diff.modifierGroups.removed.length,
      modified: diff.modifierGroups.modified.length,
    },
    modifiers: {
      added: diff.modifiers.added.length,
      removed: diff.modifiers.removed.length,
      modified: diff.modifiers.modified.length,
    },
    totalChanges: 
      diff.categories.added.length + diff.categories.removed.length + diff.categories.modified.length +
      diff.items.added.length + diff.items.removed.length + diff.items.modified.length +
      diff.variants.added.length + diff.variants.removed.length + diff.variants.modified.length +
      diff.modifierGroups.added.length + diff.modifierGroups.removed.length + diff.modifierGroups.modified.length +
      diff.modifiers.added.length + diff.modifiers.removed.length + diff.modifiers.modified.length,
  };
}
