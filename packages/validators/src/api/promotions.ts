import { z } from 'zod';

export const CreateDiscountRuleSchema = z.object({
  name: z.string().min(1).max(200),
  discount_type: z.enum(['percentage', 'fixed', 'bogo']),
  value: z.number().min(0),
  applies_to_order_types: z.array(z.string()).default(['dine_in', 'takeaway', 'delivery']),
  requires_manager_pin: z.boolean().default(false),
  max_uses_per_day: z.string().optional(),
});

export const UpdateDiscountRuleSchema = CreateDiscountRuleSchema.partial().extend({
  is_active: z.boolean().optional(),
});
