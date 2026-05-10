import { z } from 'zod';

export const CreateMenuItemSchema = z.object({
  category_id: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().max(2000).nullable().default(null),
  base_price: z.number().nonnegative(),
  tax_rate: z.number().min(0).max(50).default(0),
  image_url: z.string().url().nullable().default(null),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const UpdateMenuItemSchema = CreateMenuItemSchema.partial();

export const CreateCategorySchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).nullable().default(null),
  department_id: z.string().uuid().nullable().default(null),
  image_url: z.string().url().nullable().default(null),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
  available_from: z.string().optional(),
  available_to: z.string().optional(),
});

export const CreateVariantSchema = z.object({
  name: z.string().min(1).max(100),
  price_delta: z.number().default(0),
  is_default: z.boolean().default(false),
  sku: z.string().max(100).optional(),
});

export const CreateModifierGroupSchema = z.object({
  name: z.string().min(1).max(100),
  item_id: z.string().uuid().optional(),
  min_select: z.number().int().min(0).default(0),
  max_select: z.number().int().min(1).default(1),
  is_required: z.boolean().default(false),
});

export const CreateModifierSchema = z.object({
  group_id: z.string().uuid(),
  name: z.string().min(1).max(100),
  price: z.number().nonnegative().default(0),
  is_default: z.boolean().default(false),
  is_available: z.boolean().default(true),
});

export const BulkPriceUpdateSchema = z.object({
  item_ids: z.array(z.string().uuid()).min(1).max(500),
  price_type: z.enum(['fixed', 'percentage_increase', 'percentage_decrease']),
  value: z.number().nonnegative(),
});

export const AvailabilityToggleSchema = z.object({
  outlet_id: z.string().uuid(),
  is_available: z.boolean(),
  reason: z.string().max(500).optional(),
});

export const PlatformPriceSchema = z.object({
  prices: z.array(z.object({
    platform: z.enum(['restaurant', 'foodpanda', 'careem', 'cheetay', 'own_app']),
    price: z.number().nonnegative(),
  })),
});

export const MenuItemQuerySchema = z.object({
  category_id: z.string().uuid().optional(),
  active: z.coerce.boolean().optional(),
  search: z.string().max(100).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

// ─── Menu Version Schemas ─────────────────────────────────────────────────────

export const PublishVersionSchema = z.object({
  label: z.string().min(1).max(255).optional(),
});

export const PushVersionSchema = z.object({
  outletIds: z.array(z.string().uuid()).min(1).max(100),
});

export const ApplyVersionSchema = z.object({
  versionId: z.string().uuid(),
});

export const CreateOverrideSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  overridePricePkr: z.number().nonnegative().optional(),
  platformPrices: z.record(
    z.enum(['restaurant', 'foodpanda', 'careem', 'cheetay', 'own_app']),
    z.number().nonnegative()
  ).optional(),
  isAvailable: z.boolean().optional(),
});

export const UpdateDraftMenuSchema = z.object({
  categories: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(255),
    description: z.string().max(1000).optional(),
    imageUrl: z.string().url().optional(),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    sortOrder: z.number().int().nonnegative(),
  })).optional(),
  items: z.array(z.object({
    id: z.string().uuid().optional(),
    categoryId: z.string().uuid(),
    name: z.string().min(1).max(255),
    description: z.string().max(2000).optional(),
    basePricePkr: z.number().nonnegative(),
    sku: z.string().max(100).optional(),
    hasVariants: z.boolean().default(false),
    sortOrder: z.number().int().nonnegative(),
  })).optional(),
  variants: z.array(z.object({
    id: z.string().uuid().optional(),
    menuItemId: z.string().uuid(),
    name: z.string().min(1).max(100),
    pricePkr: z.number().nonnegative(),
    sku: z.string().max(100).optional(),
    sortOrder: z.number().int().nonnegative(),
  })).optional(),
  modifierGroups: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(100),
    isRequired: z.boolean().default(false),
    minSelections: z.number().int().nonnegative(),
    maxSelections: z.number().int().positive(),
  })).optional(),
  modifiers: z.array(z.object({
    id: z.string().uuid().optional(),
    groupId: z.string().uuid(),
    name: z.string().min(1).max(100),
    pricePkr: z.number().nonnegative(),
    sortOrder: z.number().int().nonnegative(),
  })).optional(),
});
