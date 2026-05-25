import { z } from 'zod';

export const CreateRecipeSchema = z.object({
  menu_item_id: z.string().uuid().optional(),
  variant_id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  yield_qty: z.number().positive().default(1),
  yield_unit: z.string().min(1).default('pcs'),
});

export const RecipeIngredientSchema = z.object({
  inventory_item_id: z.string().uuid(),
  qty: z.number().positive(),
  unit: z.string().min(1),
  waste_factor_pct: z.number().min(0).max(100).default(0),
  sort_order: z.number().int().min(0).default(0),
});

export const UpdateRecipeSchema = CreateRecipeSchema.partial().extend({
  is_active: z.boolean().optional(),
  ingredients: z.array(RecipeIngredientSchema).optional(),
});

export const CreateRecipeWithIngredientsSchema = CreateRecipeSchema.extend({
  ingredients: z.array(RecipeIngredientSchema).min(1),
});
