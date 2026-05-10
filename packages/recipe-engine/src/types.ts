/**
 * packages/recipe-engine/src/types.ts
 *
 * Types for recipe resolution and inventory deduction.
 */

export interface OrderItem {
  id: string;
  menu_item_id: string;
  variant_id: string | null;
  qty: number;
  modifiers: OrderItemModifier[];
}

export interface OrderItemModifier {
  modifier_id: string;
  qty: number;
}

export interface RecipeIngredient {
  inventory_item_id: string;
  base_qty: number;
  unit: string;
  waste_factor_pct: number;
  custom_conversions: Record<string, any>;
  stocking_unit: string;
  costing_method: 'fifo' | 'wavg';
  wavg_cost: number;
}

export interface ResolvedDeduction {
  inventory_item_id: string;
  gross_quantity: number;   // Quantity to deduct in stocking unit
  costing_method: 'fifo' | 'wavg';
  wavg_cost: number;
}

export interface BatchAllocation {
  batch_id: string;
  qty_deducted: number;
  unit_cost: number;
}

export interface DeductionResult {
  inventory_item_id: string;
  qty_deducted: number;
  total_cost: number;
  allocations: BatchAllocation[]; // For FIFO tracking
}
