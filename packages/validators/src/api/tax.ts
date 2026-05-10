import { z } from 'zod';

export const CreateTaxProfileSchema = z.object({
  outlet_id: z.string().uuid(),
  name: z.string().min(1),
  gst_pct: z.number().min(0).max(100),
  service_charge_pct: z.number().min(0).max(100).default(0),
  applies_to_order_types: z.array(z.string()).default(['dine_in', 'takeaway', 'delivery']),
  is_default: z.boolean().default(false),
});

export const UpdateTaxProfileSchema = CreateTaxProfileSchema.partial();
