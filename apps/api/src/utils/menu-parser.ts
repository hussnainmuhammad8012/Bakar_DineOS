/**
 * Menu Parser Utility
 * Parses menu snapshot JSON into structured menu objects with validation
 * Part of D-003 Brand-Level Menu Manager feature
 */

import { z } from 'zod';

// ─── Type Definitions ─────────────────────────────────────────────────────────

export interface MenuCategory {
  id: string;
  name: string;
  description?: string | undefined;
  imageUrl?: string | undefined;
  colorHex?: string | undefined;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string | undefined;
  basePricePkr: number;
  sku?: string | undefined;
  hasVariants: boolean;
  sortOrder: number;
}

export interface ItemVariant {
  id: string;
  menuItemId: string;
  name: string;
  pricePkr: number;
  sku?: string | undefined;
  sortOrder: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
}

export interface Modifier {
  id: string;
  groupId: string;
  name: string;
  pricePkr: number;
  sortOrder: number;
}

export interface ItemModifierGroup {
  menuItemId: string;
  modifierGroupId: string;
  sortOrder: number;
}

export interface ParsedMenu {
  categories: MenuCategory[];
  items: MenuItem[];
  variants: ItemVariant[];
  modifierGroups: ModifierGroup[];
  modifiers: Modifier[];
  itemModifierGroups: ItemModifierGroup[];
}

export interface ParseError {
  field: string;
  message: string;
  path?: string;
}

export interface ParseResult {
  success: boolean;
  data?: ParsedMenu;
  errors?: ParseError[];
}

// ─── Validation Schemas ───────────────────────────────────────────────────────

const MenuCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, 'Category name is required'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color hex format').optional(),
  sortOrder: z.number().int().nonnegative('Sort order must be non-negative'),
});

const MenuItemSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string().min(1, 'Item name is required'),
  description: z.string().optional(),
  basePricePkr: z.number()
    .nonnegative('Base price must be non-negative')
    .refine((val) => {
      const str = val.toString();
      const decimalIndex = str.indexOf('.');
      return decimalIndex === -1 || str.length - decimalIndex - 1 <= 2;
    }, 'Price must have at most 2 decimal places'),
  sku: z.string().optional(),
  hasVariants: z.boolean(),
  sortOrder: z.number().int().nonnegative('Sort order must be non-negative'),
});

const ItemVariantSchema = z.object({
  id: z.string().uuid(),
  menuItemId: z.string().uuid(),
  name: z.string().min(1, 'Variant name is required'),
  pricePkr: z.number()
    .nonnegative('Variant price must be non-negative')
    .refine((val) => {
      const str = val.toString();
      const decimalIndex = str.indexOf('.');
      return decimalIndex === -1 || str.length - decimalIndex - 1 <= 2;
    }, 'Price must have at most 2 decimal places'),
  sku: z.string().optional(),
  sortOrder: z.number().int().nonnegative('Sort order must be non-negative'),
});

const ModifierGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, 'Modifier group name is required'),
  isRequired: z.boolean(),
  minSelections: z.number().int().nonnegative('Min selections must be non-negative'),
  maxSelections: z.number().int().positive('Max selections must be positive'),
}).refine(
  (data) => data.minSelections <= data.maxSelections,
  'Min selections must be less than or equal to max selections'
).refine(
  (data) => !data.isRequired || data.minSelections > 0,
  'Required modifier groups must have min selections > 0'
);

const ModifierSchema = z.object({
  id: z.string().uuid(),
  groupId: z.string().uuid(),
  name: z.string().min(1, 'Modifier name is required'),
  pricePkr: z.number()
    .nonnegative('Modifier price must be non-negative')
    .refine((val) => {
      const str = val.toString();
      const decimalIndex = str.indexOf('.');
      return decimalIndex === -1 || str.length - decimalIndex - 1 <= 2;
    }, 'Price must have at most 2 decimal places'),
  sortOrder: z.number().int().nonnegative('Sort order must be non-negative'),
});

const ItemModifierGroupSchema = z.object({
  menuItemId: z.string().uuid(),
  modifierGroupId: z.string().uuid(),
  sortOrder: z.number().int().nonnegative('Sort order must be non-negative'),
});

const MenuSnapshotSchema = z.object({
  categories: z.array(MenuCategorySchema),
  items: z.array(MenuItemSchema),
  variants: z.array(ItemVariantSchema).optional().default([]),
  modifierGroups: z.array(ModifierGroupSchema).optional().default([]),
  modifiers: z.array(ModifierSchema).optional().default([]),
  itemModifierGroups: z.array(ItemModifierGroupSchema).optional().default([]),
});

// ─── Parser Functions ─────────────────────────────────────────────────────────

/**
 * Parse menu snapshot JSON into structured menu objects
 * @param json - JSON string containing menu snapshot
 * @returns ParseResult with parsed data or errors
 */
export function parseMenuSnapshot(json: string): ParseResult {
  try {
    // Parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (error) {
      return {
        success: false,
        errors: [{
          field: 'json',
          message: `Invalid JSON: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }],
      };
    }

    // Validate structure
    const result = MenuSnapshotSchema.safeParse(parsed);
    
    if (!result.success) {
      const errors: ParseError[] = result.error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
        path: err.path.join('.'),
      }));
      
      return {
        success: false,
        errors,
      };
    }

    const data = result.data as ParsedMenu;

    // Additional validation: items with hasVariants=true must have at least one variant
    const itemsWithVariants = data.items.filter((item) => item.hasVariants);
    const variantItemIds = new Set(data.variants.map((v) => v.menuItemId));
    
    const missingVariants = itemsWithVariants.filter((item) => !variantItemIds.has(item.id));
    if (missingVariants.length > 0) {
      return {
        success: false,
        errors: missingVariants.map((item) => ({
          field: `items.${item.id}.variants`,
          message: `Item "${item.name}" is marked as having variants but has no variants defined`,
        })),
      };
    }

    // Additional validation: category IDs referenced by items must exist
    const categoryIds = new Set(data.categories.map((c) => c.id));
    const invalidCategoryRefs = data.items.filter((item) => !categoryIds.has(item.categoryId));
    
    if (invalidCategoryRefs.length > 0) {
      return {
        success: false,
        errors: invalidCategoryRefs.map((item) => ({
          field: `items.${item.id}.categoryId`,
          message: `Item "${item.name}" references non-existent category ID: ${item.categoryId}`,
        })),
      };
    }

    // Additional validation: modifier group IDs referenced by modifiers must exist
    const modifierGroupIds = new Set(data.modifierGroups.map((g) => g.id));
    const invalidModifierGroupRefs = data.modifiers.filter((mod) => !modifierGroupIds.has(mod.groupId));
    
    if (invalidModifierGroupRefs.length > 0) {
      return {
        success: false,
        errors: invalidModifierGroupRefs.map((mod) => ({
          field: `modifiers.${mod.id}.groupId`,
          message: `Modifier "${mod.name}" references non-existent modifier group ID: ${mod.groupId}`,
        })),
      };
    }

    // Additional validation: item-modifier-group associations must reference valid IDs
    const itemIds = new Set(data.items.map((i) => i.id));
    const invalidItemModifierGroups = data.itemModifierGroups.filter(
      (assoc) => !itemIds.has(assoc.menuItemId) || !modifierGroupIds.has(assoc.modifierGroupId)
    );
    
    if (invalidItemModifierGroups.length > 0) {
      return {
        success: false,
        errors: invalidItemModifierGroups.map((assoc) => ({
          field: `itemModifierGroups`,
          message: `Invalid item-modifier-group association: item ${assoc.menuItemId}, group ${assoc.modifierGroupId}`,
        })),
      };
    }

    return {
      success: true,
      data,
    };
  } catch (error) {
    return {
      success: false,
      errors: [{
        field: 'unknown',
        message: `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }],
    };
  }
}

/**
 * Validate a parsed menu object
 * @param menu - Parsed menu object
 * @returns Array of validation errors (empty if valid)
 */
export function validateMenu(menu: ParsedMenu): ParseError[] {
  const errors: ParseError[] = [];

  // Validate items with hasVariants=true have at least one variant
  const itemsWithVariants = menu.items.filter((item) => item.hasVariants);
  const variantItemIds = new Set(menu.variants.map((v) => v.menuItemId));
  
  itemsWithVariants.forEach((item) => {
    if (!variantItemIds.has(item.id)) {
      errors.push({
        field: `items.${item.id}.variants`,
        message: `Item "${item.name}" is marked as having variants but has no variants defined`,
      });
    }
  });

  // Validate category references
  const categoryIds = new Set(menu.categories.map((c) => c.id));
  menu.items.forEach((item) => {
    if (!categoryIds.has(item.categoryId)) {
      errors.push({
        field: `items.${item.id}.categoryId`,
        message: `Item "${item.name}" references non-existent category ID: ${item.categoryId}`,
      });
    }
  });

  // Validate modifier group references
  const modifierGroupIds = new Set(menu.modifierGroups.map((g) => g.id));
  menu.modifiers.forEach((mod) => {
    if (!modifierGroupIds.has(mod.groupId)) {
      errors.push({
        field: `modifiers.${mod.id}.groupId`,
        message: `Modifier "${mod.name}" references non-existent modifier group ID: ${mod.groupId}`,
      });
    }
  });

  // Validate item-modifier-group associations
  const itemIds = new Set(menu.items.map((i) => i.id));
  menu.itemModifierGroups.forEach((assoc) => {
    if (!itemIds.has(assoc.menuItemId)) {
      errors.push({
        field: `itemModifierGroups`,
        message: `Item-modifier-group association references non-existent item ID: ${assoc.menuItemId}`,
      });
    }
    if (!modifierGroupIds.has(assoc.modifierGroupId)) {
      errors.push({
        field: `itemModifierGroups`,
        message: `Item-modifier-group association references non-existent modifier group ID: ${assoc.modifierGroupId}`,
      });
    }
  });

  return errors;
}
