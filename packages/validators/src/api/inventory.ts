import { z } from "zod";

export const AssignInventorySchema = z.object({
  outlet_id: z.string().uuid(),
  inventory_item_id: z.string().uuid(),
  opening_qty: z.number().nonnegative().optional(),
  unit_cost: z.number().nonnegative().optional(),
  reorder_point: z.number().nonnegative().optional(),
  reorder_qty: z.number().nonnegative().optional(),
});

export const BulkAssignInventorySchema = z.object({
  outlet_id: z.string().uuid(),
  items: z.array(
    z.object({
      inventory_item_id: z.string().uuid(),
      opening_qty: z.number().nonnegative().optional(),
      unit_cost: z.number().nonnegative().optional(),
    }),
  ).min(1),
});

export const PatchAssignmentSchema = z.object({
  reorder_point: z.number().nonnegative().optional(),
  reorder_qty: z.number().nonnegative().optional(),
  is_active: z.boolean().optional(),
});

export const ReceiveStockSchema = z.object({
  outlet_id: z.string().uuid(),
  qty: z.number().positive(),
  unit_cost: z.number().nonnegative().default(0),
  notes: z.string().optional(),
  purchase_order_id: z.string().uuid().optional(),
});

export const AdjustStockSchema = z.object({
  outlet_id: z.string().uuid(),
  qty: z.number(), // signed delta
  reason: z.string().min(1).max(500),
  kind: z.enum(["adjustment", "damage", "waste"]).default("adjustment"),
});

export const RecordWasteSchema = z.object({
  outlet_id: z.string().uuid(),
  inventory_item_id: z.string().uuid(),
  qty: z.number().positive(),
  category: z.enum(["damage", "waste", "spoilage", "other"]).default("waste"),
  reason: z.string().min(1).max(1000),
});
